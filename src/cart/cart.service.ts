import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import { PrismaService } from '../prisma/prisma.service.js';

const MAX_QUANTITY_PER_ITEM = 99;

@Injectable()
export class CartService {
  constructor(private readonly prisma: PrismaService) {}

  async getCart(userId: string) {
    const cart = await this.ensureCart(userId);
    return this.view(cart.id);
  }

  async addItem(userId: string, productId: string, quantity: number) {
    const product = await this.prisma.product.findFirst({
      where: { id: productId, isActive: true },
    });
    if (!product) throw new NotFoundException('Product Not Found');

    const cart = await this.ensureCart(userId);
    const existing = await this.prisma.cartItem.findUnique({
      where: { cartId_productId: { cartId: cart.id, productId: product.id } },
    });
    const newQuantity = (existing?.quantity ?? 0) + quantity;

    if (newQuantity > MAX_QUANTITY_PER_ITEM) {
      throw new BadRequestException(
        `Maximum ${MAX_QUANTITY_PER_ITEM} units per item`,
      );
    }

    if (newQuantity > product.stock) {
      throw new ConflictException(`Only ${product.stock} in stock`);
    }

    await this.prisma.cartItem.upsert({
      where: { cartId_productId: { cartId: cart.id, productId } },
      create: { cartId: cart.id, productId, quantity: newQuantity },
      update: { quantity: newQuantity },
    });

    return this.view(cart.id);
  }

  async update(userId: string, productId: string, quantity: number) {
    const cart = await this.ensureCart(userId);
    const item = await this.prisma.cartItem.findUnique({
      where: { cartId_productId: { productId, cartId: cart.id } },
      include: { product: true },
    });

    if (!item) throw new NotFoundException('Item not in cart');
    if (!item.product.isActive)
      throw new ConflictException('Product is no longer available');
    if (quantity > item.product.stock) {
      throw new ConflictException(`Only ${item.product.stock} in stock`);
    }

    await this.prisma.cartItem.update({
      where: { id: item.id },
      data: { quantity },
    });
  }

  async removeItem(userId: string, productId: string) {
    const cart = await this.ensureCart(userId);
    await this.prisma.cartItem.deleteMany({
      where: { cartId: cart.id, productId },
    });
    return this.view(cart.id);
  }

  async clear(userId: string) {
    const cart = await this.ensureCart(userId);
    await this.prisma.cartItem.deleteMany({ where: { cartId: cart.id } });
    return this.view(cart.id);
  }

  // One cart per user (Cart.userId is unique); created on first use.
  private ensureCart(userId: string) {
    return this.prisma.cart.upsert({
      where: { userId },
      create: { userId },
      update: {},
    });
  }

  private async view(cartId: string) {
    const cart = await this.prisma.cart.findUniqueOrThrow({
      where: { id: cartId },
      include: {
        items: {
          include: { product: true },
          orderBy: { product: { name: 'asc' } },
        },
      },
    });

    const items = cart.items.map((item) => ({
      productId: item.productId,
      name: item.product.name,
      unitPriceCents: item.product.priceCents,
      quantity: item.quantity,
      lineTotalCents: item.product.priceCents * item.quantity,
      isAvailable: item.product.isActive && item.product.stock >= item.quantity,
    }));

    return {
      id: cart.id,
      items,
      itemCount: items.reduce((sum, i) => sum + i.quantity, 0),
      subtotalCents: items.reduce((sum, i) => sum + i.lineTotalCents, 0),
    };
  }
}
