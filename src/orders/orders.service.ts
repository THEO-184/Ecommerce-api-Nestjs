import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { AuthUser } from '../auth/auth.types.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { ListOrdersQueryDto } from './orders.dto.js';

const orderInclude = {
  items: {
    include: { product: { select: { name: true } } },
    orderBy: { productId: 'asc' },
  },
} as const;

interface OrderRow {
  id: string;
  status: string;
  totalCents: number;
  createdAt: Date;
  items: {
    productId: string;
    quantity: number;
    unitPriceCents: number;
    product: { name: string };
  }[];
}

function toView(order: OrderRow) {
  return {
    id: order.id,
    status: order.status,
    totalCents: order.totalCents,
    createdAt: order.createdAt,
    items: order.items.map((item) => ({
      productId: item.productId,
      name: item.product.name,
      unitPriceCents: item.unitPriceCents,
      quantity: item.quantity,
      lineTotalCents: item.unitPriceCents * item.quantity,
    })),
  };
}

@Injectable()
export class OrdersService {
  constructor(private readonly prisma: PrismaService) {}

  checkout(userId: string) {
    // Interactive transaction: if anything below throws, every change
    // (cart deletion, stock decrements, order creation) is rolled back.
    return this.prisma.$transaction(async (tx) => {
      const cart = await tx.cart.findUnique({
        where: { userId },
        include: { items: { include: { product: true } } },
      });

      if (!cart || cart.items.length === 0) {
        throw new BadRequestException('Cart is empty');
      }

      // Claim the cart lines first. A concurrent checkout of the same cart
      // waits here, then finds nothing left to delete and fails, instead of
      // creating a second order from the same items.
      const cartItems = await tx.cartItem.deleteMany({
        where: { cartId: cart.id },
      });

      if (cartItems.count !== cart.items.length) {
        throw new ConflictException(
          'Cart Changed during checkout!. please retruy again',
        );
      }

      // Always lock products in the same order (by id) so two checkouts
      // containing the same products can't deadlock each other.

      const items = [...cart.items].sort((a, b) =>
        a.productId.localeCompare(b.productId),
      );

      for (const item of items) {
        if (!item.product.isActive) {
          throw new ConflictException(
            `"${item.product.name}" is no longer available`,
          );
        }

        // Atomic check-and-decrement (same pattern as the admin stock route).
        const result = await tx.product.updateMany({
          where: {
            id: item.productId,
            isActive: true,
            stock: { gte: item.quantity },
          },
          data: { stock: { decrement: item.quantity } },
        });

        if (result.count === 0) {
          throw new ConflictException(
            `Insufficient stock for "${item.product.name}"`,
          );
        }
      }

      const totalCents = items.reduce(
        (sum, item) => sum + item.product.priceCents * item.quantity,
        0,
      );

      const order = await tx.order.create({
        data: {
          userId,
          totalCents,
          items: {
            create: items.map((item) => ({
              productId: item.productId,
              quantity: item.quantity,
              unitPriceCents: item.product.priceCents, // price snapshot
            })),
          },
        },
        include: orderInclude,
      });

      return toView(order);
    });
  }

  async list(userId: string, query: ListOrdersQueryDto) {
    const { page, limit } = query;
    const where = { userId };

    const [orders, total] = await this.prisma.$transaction([
      this.prisma.order.findMany({
        where,
        include: orderInclude,
        orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.order.count({ where }),
    ]);
    return { items: orders.map(toView), page, limit, total };
  }

  async findOne(user: AuthUser, id: string) {
    const order = await this.prisma.order.findFirst({
      where: user.role === 'ADMIN' ? { id } : { id, userId: user.id },
      include: orderInclude,
    });

    if (!order) throw new NotFoundException('Order not Found');
    return toView(order);
  }

  async cancel(user: AuthUser, id: string) {
    return this.prisma.$transaction(async (tx) => {
      const order = await tx.order.findFirst({
        where: user.role === 'ADMIN' ? { id } : { id, userId: user.id },
        include: { items: true },
      });

      if (!order) throw new NotFoundException('Order Not Found');

      // The status condition makes this safe against double-cancel and
      // against a payment arriving at the same moment: only one wins.
      const cancelled = await tx.order.updateMany({
        where: { id, status: 'PENDING' },
        data: { status: 'CANCELLED' },
      });

      if (cancelled.count === 0) {
        throw new ConflictException(
          `Order is ${order.status.toLowerCase()} and cannot be cancelled`,
        );
      }

      const items = [...order.items].sort((a, b) =>
        a.productId.localeCompare(b.productId),
      );

      for (const item of items) {
        await tx.product.update({
          where: { id: item.productId },
          data: { stock: { decrement: item.quantity } },
        });
      }

      const updated = await tx.order.findUniqueOrThrow({
        where: { id },
        include: orderInclude,
      });
      return toView(updated);
    });
  }
}
