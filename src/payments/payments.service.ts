import {
  ConflictException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { randomBytes } from 'node:crypto';

import type { AuthUser } from '../auth/auth.types.js';
import { ENV, type Env } from '../config/env.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { PaystackService } from './paystack.service.js';

@Injectable()
export class PaymentsService {
  private readonly logger = new Logger(PaymentsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly paystack: PaystackService,
    @Inject(ENV) private readonly env: Env,
  ) {}

  async pay(user: AuthUser, orderId: string) {
    // Only the owner can pay; anyone else gets the same 404 as a missing order.
    const order = await this.prisma.order.findFirst({
      where: { id: orderId, userId: user.id },
      include: { payment: true },
    });
    if (!order) throw new NotFoundException('Order not found');
    if (order.status !== 'PENDING') {
      throw new ConflictException(
        `Order is ${order.status.toLowerCase()} and cannot be paid`,
      );
    }

    // Idempotent: paying again returns the same payment link.
    if (order.payment?.authorizationUrl) {
      return this.payView(order.id, order.payment);
    }
    if (order.payment) {
      throw new ConflictException('Payment is being prepared, please retry');
    }

    const account = await this.prisma.user.findUniqueOrThrow({
      where: { id: user.id },
      select: { email: true },
    });

    // Write our record first (Payment.orderId is unique, so two simultaneous
    // requests can't both proceed), then call the provider.
    const reference = `order-${order.id}-${randomBytes(4).toString('hex')}`;
    try {
      await this.prisma.payment.create({
        data: {
          orderId: order.id,
          reference,
          amountCents: order.totalCents,
          currency: this.env.PAYSTACK_CURRENCY,
        },
      });
    } catch (error) {
      if ((error as { code?: string }).code === 'P2002') {
        throw new ConflictException('Payment is being prepared, please retry');
      }
      throw error;
    }

    try {
      const init = await this.paystack.initialize({
        email: account.email,
        amountCents: order.totalCents,
        reference,
        metadata: { orderId: order.id },
      });
      const payment = await this.prisma.payment.update({
        where: { orderId: order.id },
        data: { authorizationUrl: init.authorization_url },
      });
      return this.payView(order.id, payment);
    } catch (error) {
      // Compensate: remove the half-created record so the customer can retry.
      await this.prisma.payment
        .delete({ where: { orderId: order.id } })
        .catch(() => undefined);
      throw error;
    }
  }

  async confirm(reference: string) {
    const payment = await this.prisma.payment.findUnique({
      where: { reference },
      include: { order: { select: { status: true } } },
    });
    if (!payment) throw new NotFoundException('Payment not found');

    if (payment.status === 'SUCCEEDED') {
      return this.confirmView(
        payment.orderId,
        payment.order.status,
        payment.status,
      );
    }

    // Never trust the redirect: ask Paystack what really happened.
    const data = await this.paystack.verify(reference);
    if (data.status !== 'success') {
      return {
        ...this.confirmView(
          payment.orderId,
          payment.order.status,
          payment.status,
        ),
        providerStatus: data.status,
      };
    }
    if (
      data.amount !== payment.amountCents ||
      data.currency !== payment.currency
    ) {
      this.logger.error(
        `Amount mismatch for ${reference}: expected ${payment.amountCents} ${payment.currency}, got ${data.amount} ${data.currency}`,
      );
      throw new ConflictException('Payment amount mismatch');
    }

    return this.prisma.$transaction(async (tx) => {
      // Guarded transitions: only the first confirmation changes anything.
      const claimed = await tx.payment.updateMany({
        where: { id: payment.id, status: { not: 'SUCCEEDED' } },
        data: { status: 'SUCCEEDED', paidAt: new Date() },
      });
      const paidNow = await tx.order.updateMany({
        where: { id: payment.orderId, status: 'PENDING' },
        data: { status: 'PAID' },
      });
      if (claimed.count === 1 && paidNow.count === 0) {
        this.logger.error(
          `REFUND NEEDED: payment ${reference} succeeded but order ${payment.orderId} is no longer PENDING`,
        );
      }

      const order = await tx.order.findUniqueOrThrow({
        where: { id: payment.orderId },
        select: { status: true },
      });
      return this.confirmView(payment.orderId, order.status, 'SUCCEEDED');
    });
  }

  private payView(
    orderId: string,
    payment: {
      reference: string;
      amountCents: number;
      currency: string;
      authorizationUrl: string | null;
    },
  ) {
    return {
      orderId,
      reference: payment.reference,
      amountCents: payment.amountCents,
      currency: payment.currency,
      authorizationUrl: payment.authorizationUrl,
    };
  }

  private confirmView(
    orderId: string,
    orderStatus: string,
    paymentStatus: string,
  ) {
    return { orderId, orderStatus, paymentStatus };
  }
}
