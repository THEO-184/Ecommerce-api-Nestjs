import { Global, Module } from '@nestjs/common';
import { ENV, envSchema } from './env.js';

@Global()
@Module({
  providers: [
    {
      provide: ENV,
      useFactory: () => envSchema.parse(process.env),
    },
  ],
  exports: [ENV],
})
export class AppConfigModule {}
