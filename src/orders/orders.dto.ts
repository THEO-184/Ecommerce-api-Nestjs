import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

const orderIdParamSchema = z.object({ id: z.uuid() });

const listOrdersQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

export class OrderIdParamDto extends createZodDto(orderIdParamSchema) {}
export class ListOrdersQueryDto extends createZodDto(listOrdersQuerySchema) {}
