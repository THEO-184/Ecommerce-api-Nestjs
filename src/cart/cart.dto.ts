import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

const productIdParamSchema = z.object({ productId: z.uuid() });

const addItemSchema = z.object({
  productId: z.uuid(),
  quantity: z.number().int().min(1).max(99).default(1),
});

const updateItemSchema = z.object({
  quantity: z.number().int().min(1).max(99),
});

export class CartProductIdParamDto extends createZodDto(productIdParamSchema) {}
export class AddCartItemDto extends createZodDto(addItemSchema) {}
export class UpdateCartItemDto extends createZodDto(updateItemSchema) {}
