import { Controller, Get, HttpCode, Param, Post, Query } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';

import type { AuthUser } from '../auth/auth.types.js';
import { CurrentUser, Public } from '../auth/decorators.js';
import { PayOrderParamDto, PaymentCallbackQueryDto } from './payments.dto.js';
import { PaymentsService } from './payments.service.js';

@Controller()
export class PaymentsController {
  constructor(private readonly payments: PaymentsService) {}

  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @HttpCode(200)
  @Post('orders/:id/pay')
  pay(@CurrentUser() user: AuthUser, @Param() params: PayOrderParamDto) {
    return this.payments.pay(user, params.id);
  }

  // Paystack redirects the customer's browser here after payment.
  @Public()
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @Get('payments/callback')
  callback(@Query() query: PaymentCallbackQueryDto) {
    return this.payments.confirm(query.reference);
  }
}
