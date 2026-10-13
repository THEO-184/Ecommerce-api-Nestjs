import { Controller, Get } from '@nestjs/common';
import { HealthCheckService } from '@nestjs/terminus';

@Controller('health')
export class HealthController {
  constructor(private readonly health: HealthCheckService) {}

  // Liveness: "is the process running?" Never check the database here.
  @Get('live')
  live() {
    return { status: 'ok' };
  }

  // Readiness: "can I serve users?" The empty list [] is where
  // database checks will go in Step 2.
  @Get('ready')
  check() {
    return this.health.check([]);
  }
}
