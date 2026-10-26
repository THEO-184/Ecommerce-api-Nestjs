import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import {
  AdjustStockDto,
  CreateProductDto,
  ListProductsQueryDto,
  UpdateProductDto,
} from './products.dto.js';

@Injectable()
export class ProductsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(query: ListProductsQueryDto) {
    const { maxPrice, q, limit, page, minPrice } = query;
    const where = {
      isActive: true,
      ...(q
        ? {
            OR: [
              { name: { contains: q, mode: 'insensitive' as const } },
              { description: { contains: q, mode: 'insensitive' as const } },
            ],
          }
        : {}),
      ...(minPrice !== undefined || maxPrice !== undefined
        ? { priceCents: { gte: minPrice, lte: maxPrice } }
        : {}),
    };

    const [items, total] = await this.prisma.$transaction([
      this.prisma.product.findMany({
        where,
        orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.product.count(),
    ]);

    return { items, page, limit, total };
  }

  async findOne(id: string) {
    const product = await this.prisma.product.findFirst({
      where: { id, isActive: true },
    });

    if (!product) throw new NotFoundException('Product not found');
    return product;
  }

  create(dto: CreateProductDto) {
    return this.prisma.product.create({ data: dto });
  }

  update(id: string, dto: UpdateProductDto) {
    return this.orNotFound(
      this.prisma.product.update({ where: { id }, data: dto }),
    );
  }

  async remove(id: string) {
    await this.orNotFound(
      this.prisma.product.update({ where: { id }, data: { isActive: false } }),
    );
  }

  async changeStock(id: string, dto: AdjustStockDto) {
    if (dto.set !== undefined) {
      await this.orNotFound(
        this.prisma.product.update({ where: { id }, data: { stock: dto.set } }),
      );
    }

    const delta = dto.adjust ?? 0;
    // One atomic statement: the stock check and the change happen together,
    // so two simultaneous requests can't push stock below zero.

    const result = await this.prisma.product.updateMany({
      where: { id, ...(delta < 0 ? { stock: { gte: -delta } } : {}) },
      data: { stock: { increment: delta } },
    });

    if (result.count === 0) {
      const exists = await this.prisma.product.findUnique({
        where: { id },
        select: { id: true },
      });

      if (!exists) throw new NotFoundException('Product Not Found');
      throw new ConflictException('Insufficient stock for this adjustment');
    }

    return this.prisma.product.findUniqueOrThrow({ where: { id } });
  }

  private async orNotFound<T>(operation: Promise<T>): Promise<T> {
    try {
      return await operation;
    } catch (error) {
      if ((error as { code?: string }).code === 'P2025') {
        throw new NotFoundException('Product not found');
      }
      throw error;
    }
  }
}
