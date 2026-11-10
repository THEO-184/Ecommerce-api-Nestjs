import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

const payOrderParamSchema = z.object({ id: z.uuid() });

const callbackQuerySchema = z.object({
  reference: z.string().trim().min(1).max(100),
});

export class PayOrderParamDto extends createZodDto(payOrderParamSchema) {}
export class PaymentCallbackQueryDto extends createZodDto(
  callbackQuerySchema,
) {}
