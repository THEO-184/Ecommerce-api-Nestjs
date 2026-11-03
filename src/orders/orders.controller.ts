import { Controller, Get, HttpCode, Param, Post, Query } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import type { AuthUser } from '../auth/auth.types.js';
import { CurrentUser } from '../auth/decorators.js';
import { ListOrdersQueryDto, OrderIdParamDto } from './orders.dto.js';
import { OrdersService } from './orders.service.js';

@Controller('orders')
export class OrdersController {
  constructor(private readonly orders: OrdersService) {}

  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post('checkout')
  checkout(@CurrentUser() user: AuthUser) {
    return this.orders.checkout(user.id);
  }

  @Get()
  list(@CurrentUser() user: AuthUser, @Query() query: ListOrdersQueryDto) {
    return this.orders.list(user.id, query);
  }

  @Get(':id')
  findOne(@Param() params: OrderIdParamDto, @CurrentUser() user: AuthUser) {
    return this.orders.findOne(user, params.id);
  }

  @HttpCode(200)
  @Post(':id/cancel')
  cancel(@CurrentUser() user: AuthUser, @Param() params: OrderIdParamDto) {
    return this.orders.cancel(user, params.id);
  }
}
