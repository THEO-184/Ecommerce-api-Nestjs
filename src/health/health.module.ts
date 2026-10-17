import { Module } from '@nestjs/common';
import { TerminusModule } from '@nestjs/terminus';
import { HealthController } from './health.controller.js';
import { PrismaHealthIndicator } from './prisma.health.js';

@Module({
  providers: [PrismaHealthIndicator],
  imports: [TerminusModule],
  controllers: [HealthController],
})
export class HealthModule {}
