import {
  BadGatewayException,
  Inject,
  Injectable,
  Logger,
} from '@nestjs/common';
import { type Env, ENV } from '../config/env.js';

const BASE_URL = 'https://api.paystack.co';

interface PaystackResponse<T> {
  status: boolean;
  message: string;
  data: T;
}

export interface InitializeData {
  authorization_url: string;
  access_code: string;
  reference: string;
}

export interface VerifyData {
  status: string;
  reference: string;
  amount: number;
  currency: string;
}

@Injectable()
export class PaystackService {
  private readonly logger = new Logger(PaystackService.name);

  constructor(@Inject(ENV) private readonly env: Env) {}

  initialize(input: {
    email: string;
    amountCents: number;
    reference: string;
    metadata: Record<string, string>;
  }) {
    return this.request<InitializeData>('POST', '/transaction/initialize', {
      email: input.email,
      amount: input.amountCents,
      currency: this.env.PAYSTACK_CURRENCY,
      reference: input.reference,
      callback_url: this.env.PAYSTACK_CALLBACK_URL,
      metadata: input.metadata,
    });
  }

  verify(reference: string) {
    return this.request<VerifyData>(
      'GET',
      `/transaction/verify/${encodeURIComponent(reference)}`,
    );
  }

  private async request<T>(
    method: 'GET' | 'POST',
    path: string,
    body?: unknown,
  ): Promise<T> {
    let res: Awaited<ReturnType<typeof fetch>>;
    try {
      res = await fetch(`${BASE_URL}${path}`, {
        method,
        headers: {
          Authorization: `Bearer ${this.env.PAYSTACK_SECRET_KEY}`,
          'Content-Type': 'application/json',
        },
        body: body ? JSON.stringify(body) : undefined,
        signal: AbortSignal.timeout(10_000),
      });
    } catch (err) {
      this.logger.error(`Paystack ${method} ${path} unreachable`, err);
      throw new BadGatewayException('Payment provider unreachable');
    }

    const json = (await res
      .json()
      .catch(() => null)) as PaystackResponse<T> | null;

    if (!res.ok || !json?.status) {
      // The provider's message goes to our logs only, never to the client.
      this.logger.error(
        `Paystack ${method} ${path} failed (${res.status}): ${json?.message}`,
      );
      throw new BadGatewayException('Payment provider error');
    }
    return json.data;
  }
}
