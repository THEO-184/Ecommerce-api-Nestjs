import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
} from '@nestjs/common';
import type { AuthUser } from '../auth/auth.types.js';
import { CurrentUser } from '../auth/decorators.js';
import {
  AddCartItemDto,
  CartProductIdParamDto,
  UpdateCartItemDto,
} from './cart.dto.js';
import { CartService } from './cart.service.js';

@Controller('cart')
export class CartController {
  constructor(private readonly cart: CartService) {}

  @Get()
  getCart(@CurrentUser() user: AuthUser) {
    return this.cart.getCart(user.id);
  }

  @HttpCode(200)
  @Post('items')
  addItem(@Body() dto: AddCartItemDto, @CurrentUser() user: AuthUser) {
    return this.cart.addItem(user.id, dto.productId, dto.quantity);
  }

  @Patch('items/:productId')
  updateItem(
    @CurrentUser() user: AuthUser,
    @Body() dto: UpdateCartItemDto,
    @Param() params: CartProductIdParamDto,
  ) {
    return this.cart.update(user.id, params.productId, dto.quantity);
  }

  @Delete('items/:productId')
  deleteItem(
    @CurrentUser() user: AuthUser,
    @Param() params: CartProductIdParamDto,
  ) {
    return this.cart.removeItem(user.id, params.productId);
  }

  @Delete()
  clear(@CurrentUser() user: AuthUser) {
    return this.cart.clear(user.id);
  }
}
