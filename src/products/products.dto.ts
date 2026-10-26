import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

const productIdParamSchema = z.object({ id: z.uuid() });

const listProductsQuerySchema = z
  .object({
    q: z.string().trim().min(1).max(100).optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(20),
    minPrice: z.coerce.number().int().min(0).optional(),
    maxPrice: z.coerce.number().int().min(0).optional(),
  })
  .refine(
    (d) =>
      d.minPrice === undefined ||
      d.maxPrice === undefined ||
      d.minPrice <= d.maxPrice,
    {
      message: 'minPrice must be less than or equal to maxPrice',
      path: ['minPrice'],
    },
  );

const createProductSchema = z.object({
  name: z.string().trim().min(1).max(200),
  description: z.string().trim().max(2000).optional(),
  priceCents: z.number().int().min(1).max(100_000_000),
  stock: z.number().int().min(0).max(1_000_000).default(0),
});

const updateProductSchema = z
  .object({
    name: z.string().trim().min(1).max(200).optional(),
    description: z.string().trim().max(2000).nullable().optional(),
    priceCents: z.number().int().min(1).max(100_000_000).optional(),
    isActive: z.boolean().optional(),
  })
  .refine((d) => Object.keys(d).length > 0, {
    message: 'At least one field is required',
  });

const adjustStockSchema = z
  .object({
    set: z.number().int().min(0).max(1_000_000).optional(),
    adjust: z.number().int().min(-1_000_000).max(1_000_000).optional(),
  })
  .refine((d) => (d.set === undefined) !== (d.adjust === undefined), {
    message: 'Provide exactly one of "set" or "adjust"',
  });

export class ProductIdParamDto extends createZodDto(productIdParamSchema) {}
export class ListProductsQueryDto extends createZodDto(
  listProductsQuerySchema,
) {}
export class CreateProductDto extends createZodDto(createProductSchema) {}
export class UpdateProductDto extends createZodDto(updateProductSchema) {}
export class AdjustStockDto extends createZodDto(adjustStockSchema) {}
