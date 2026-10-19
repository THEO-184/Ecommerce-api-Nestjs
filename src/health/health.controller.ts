import { Controller, Get } from '@nestjs/common';
import { HealthCheckService } from '@nestjs/terminus';
import { Public } from '../auth/decorators.js';
import { PrismaHealthIndicator } from './prisma.health.js';

@Public()
@Controller('health')
export class HealthController {
  constructor(
    private readonly health: HealthCheckService,
    private readonly prismaHealth: PrismaHealthIndicator,
  ) {}

  // Liveness: "is the process running?" Never check the database here.
  @Get('live')
  live() {
    return { status: 'ok' };
  }

  // Readiness: "can I serve users?" The empty list [] is where
  // database checks will go in Step 2.
  @Get('ready')
  check() {
    return this.health.check([() => this.prismaHealth.isHealthy('database')]);
  }
}
