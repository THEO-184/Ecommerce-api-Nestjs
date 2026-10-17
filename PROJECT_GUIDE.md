# E-Commerce API: Project Handoff (README)

## READ THIS FIRST: how to teach me (instructions for Claude)

I am a **beginner**. Ignore anything saying I am intermediate.

1. **One small step at a time, but make each step substantial.** Give one step (or one feature part), then STOP and wait for me. Don't split things into tiny pieces: back-and-forth costs me tokens. Focus on actual working features.
2. **Explain concepts in plain technical words**, briefly. **No real-world analogies or scenarios unless I ask.** Explain key decisions and trade-offs in a line or two.
3. **When a file changes, give the COMPLETE file with its exact path, and state what was added/changed.** Do NOT say "replace X with"; just present the full file and list the change. Never give partial snippets or "add this somewhere". If you haven't seen a file's current contents, say so; use a one-line PowerShell command for tiny edits, or ask me to paste the file once.
4. **Start every reply by telling me where I am** ("You are on Step X, part Y").
5. **Give ready-to-run terminal commands** for testing, and the exact expected output.
6. **NO checkpoint questions.** Only ask a question if you truly need information from me.
7. If I paste an error, explain it in one or two plain sentences, then give the fix.
8. When I say "handoff", regenerate this README with the latest state (as a downloadable file).
9. Keep replies short and focused. Don't repeat earlier material or switch plans mid-way.
10. Don't guess about library versions or APIs you are unsure of. Search the current docs first and say when something is unverified. Don't ask me to paste my password.

## Environment

- **Windows, PowerShell (pwsh).** Use `curl.exe` (not `curl`) and PowerShell-compatible commands.
- Node 24.x (24.19.0). TypeScript 6.0.3. ESM with `.js` suffixes on relative imports (e.g. `'./config/env.js'`). VS Code.
- Port 3000 stuck? `npx kill-port 3000`.
- Run the app: `npm run start:dev` (script is `nest start --watch --env-file=.env`; the watcher does NOT re-read package.json or .env, so restart it after changing those). Test with curl in a **second** terminal.
- `.npmrc` in the project root has `legacy-peer-deps=true` (needed for `nestjs-zod`).
- `psql` not on PATH. Session fix: `$env:Path += ";C:\Program Files\PostgreSQL\16\bin"`. Permanent: `[Environment]::SetEnvironmentVariable("Path", [Environment]::GetEnvironmentVariable("Path","User") + ";C:\Program Files\PostgreSQL\16\bin","User")`, then reopen the terminal.
- Postgres: **PostgreSQL 17.11 on port 5432 (used by the project)**; PostgreSQL 16 on port 5433 (ignore). Database `ecommerce` exists. Connect: `psql -U postgres -p 5432 -d ecommerce`.

## Project goal

Backend API for an e-commerce platform (roadmap.sh project): sign up / log in, view and search products, add/remove cart items, checkout and pay with Stripe, plus an admin-only area to add products, set prices and manage stock.

## Stack

NestJS **12** (ESM-only), TypeScript (strict), PostgreSQL 17, **Prisma 7.10.0** (with `@prisma/adapter-pg`), zod (use `z.url()`, not the deprecated `z.string().url()`), nestjs-zod, nestjs-pino, @nestjs/throttler, @nestjs/terminus **12** (ESM, uses `HealthIndicatorService`), helmet, bcryptjs, tsx. Later: JWT, Redis, BullMQ, Stripe, tests (vitest), Swagger. MongoDB is not used.

## Architecture

Modular monolith: Auth, Users, Products, Cart, Orders/Payments modules, one Postgres database, Stripe as the external service, JWT for authentication.

## Roadmap

| Step | Focus                                                                          | Status                                           |
| ---- | ------------------------------------------------------------------------------ | ------------------------------------------------ |
| 1    | Foundation (config, logging, error filter, health, graceful shutdown)          | **DONE**                                         |
| 2    | Database with Prisma: schema, migrations, PrismaService, health DB check, seed | **DONE except confirming the seed ran (part 9)** |
| 3    | Auth: signup/login, password hashing (bcryptjs), JWT, roles (CUSTOMER/ADMIN)   | TODO (next)                                      |
| 4    | Products: CRUD, search, pagination, admin-only routes                          | TODO                                             |
| 5    | Cart: add/remove items, stock checks                                           | TODO                                             |
| 6    | Checkout + Stripe: orders, transactions, webhooks                              | TODO                                             |
| 7    | Quality: tests, rate limiting, Swagger                                         | TODO                                             |

## Step 1 results (done)

- Health routes are **outside** the `/api` prefix: `GET /health/live` returns `{"status":"ok"}`; `GET /health/ready` includes the database check. Everything else is under `/api`.
- `GET /api/does-not-exist` returns the custom JSON 404 (`statusCode`, `error`, `path`, `requestId`). `GET /health` (no route, outside the prefix) returns Express's plain HTML 404: normal, not a bug.
- CORS locked down (`origin: false`). For a frontend later use a specific origin, not `'*'`.
- Minor quirk: the error body's `path` drops `/api` (Nest strips it from `req.url`). Optional fix: use `req.originalUrl` in the filter.
- Skipped optional checks: x-request-id echo test, env validation crash test, Ctrl+C shutdown, Authorization header redaction.

## Step 2 state

### Done and working

- Prisma 7.10.0 installed (an earlier `npx prisma init` pulled Prisma 8.0.0-rc.22, which was abandoned; `prisma@prev`/`@prisma/client@7` used instead). Harmless leftovers from that init: `"postinstall": "prisma skills sync || exit 0"` in package.json and folders `.agents`, `.claude`, `.cursor`, `.devin`.
- npm warnings to ignore: `allow-scripts` notices, "9 vulnerabilities". **Never run `npm audit fix --force`.**
- `.env` contains `PORT`/`LOG_LEVEL` etc., `DATABASE_URL="postgresql://postgres:<password>@localhost:5432/ecommerce"`, plus (added in part 9) `SEED_ADMIN_EMAIL` and `SEED_ADMIN_PASSWORD`. `.env` is git-ignored (confirmed).
- Generated Prisma client lives in **`src/generated/prisma`** (moved inside `src/` so Nest's build output layout doesn't break). `/src/generated` was added to `.gitignore` by a command (not re-verified). Regenerate with `npx prisma generate` (Prisma 7 does not generate on `migrate dev`).
- First migration `init` created all tables (confirmed). Schema valid, app boots, `/health/ready` DB check written.

### Pending: seed (part 9)

Files were given but I have not reported the result. Verify:

1. `npm install bcryptjs` and `npm install -D tsx` done?
2. `SEED_ADMIN_EMAIL=admin@example.com` and `SEED_ADMIN_PASSWORD` in `.env`?
3. `npx prisma db seed` prints `Seed complete`?
4. `psql -U postgres -p 5432 -d ecommerce -c "SELECT email, role FROM \"User\";" -c "SELECT name, \"priceCents\", stock FROM \"Product\";"` shows 1 admin and 5 products (last product has `stock: 0`)?
   Also, `/health/ready` expected: `{"status":"ok","info":{"database":{"status":"up"}},"error":{},"details":{"database":{"status":"up"}}}` (I haven't seen the result of this test either).

### Current files

`prisma/schema.prisma`

```prisma
generator client {
  provider = "prisma-client"
  output   = "../src/generated/prisma"
}

datasource db {
  provider = "postgresql"
}

enum Role {
  CUSTOMER
  ADMIN
}

enum OrderStatus {
  PENDING
  PAID
  FAILED
  CANCELLED
}

enum PaymentStatus {
  PENDING
  SUCCEEDED
  FAILED
}

model User {
  id           String   @id @default(uuid())
  email        String   @unique
  passwordHash String
  role         Role     @default(CUSTOMER)
  createdAt    DateTime @default(now())
  updatedAt    DateTime @updatedAt

  cart   Cart?
  orders Order[]
}

model Product {
  id          String   @id @default(uuid())
  name        String
  description String?
  priceCents  Int
  stock       Int      @default(0)
  isActive    Boolean  @default(true)
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt

  cartItems  CartItem[]
  orderItems OrderItem[]
}

model Cart {
  id        String   @id @default(uuid())
  userId    String   @unique
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt

  user  User       @relation(fields: [userId], references: [id], onDelete: Cascade)
  items CartItem[]
}

model CartItem {
  id        String @id @default(uuid())
  cartId    String
  productId String
  quantity  Int    @default(1)

  cart    Cart    @relation(fields: [cartId], references: [id], onDelete: Cascade)
  product Product @relation(fields: [productId], references: [id])

  @@unique([cartId, productId])
}

model Order {
  id         String      @id @default(uuid())
  userId     String
  status     OrderStatus @default(PENDING)
  totalCents Int
  createdAt  DateTime    @default(now())
  updatedAt  DateTime    @updatedAt

  user    User        @relation(fields: [userId], references: [id])
  items   OrderItem[]
  payment Payment?

  @@index([userId])
}

model OrderItem {
  id             String @id @default(uuid())
  orderId        String
  productId      String
  quantity       Int
  unitPriceCents Int

  order   Order   @relation(fields: [orderId], references: [id], onDelete: Cascade)
  product Product @relation(fields: [productId], references: [id])

  @@index([orderId])
}

model Payment {
  id                    String        @id @default(uuid())
  orderId               String        @unique
  status                PaymentStatus @default(PENDING)
  amountCents           Int
  stripeSessionId       String?       @unique
  stripePaymentIntentId String?       @unique
  createdAt             DateTime      @default(now())
  updatedAt             DateTime      @updatedAt

  order Order @relation(fields: [orderId], references: [id])
}
```

Design notes: money is integer cents; `OrderItem.unitPriceCents` is a price snapshot; no cascade on `Order.user` / `OrderItem.product` (history is preserved); products are hidden with `isActive=false`, not deleted; `@@unique([cartId, productId])` means re-adding a product increases quantity.

`prisma.config.ts`

```ts
import 'dotenv/config';
import { defineConfig, env } from 'prisma/config';

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
    seed: 'tsx prisma/seed.ts',
  },
  datasource: {
    url: env('DATABASE_URL'),
  },
});
```

`src/config/env.ts`

```ts
import { z } from 'zod';

export const envSchema = z.object({
  NODE_ENV: z
    .enum(['development', 'production', 'test'])
    .default('development'),
  PORT: z.coerce.number().default(3000),
  LOG_LEVEL: z.enum(['debug', 'info', 'warn', 'error']).default('info'),
  DATABASE_URL: z.url(),
});

export type Env = z.infer<typeof envSchema>;
export const ENV = Symbol('ENV');
```

(Step 3 will add `JWT_SECRET`, expiry settings, etc. Seed variables are read directly by `prisma/seed.ts`, not through `envSchema`.)

`src/config/config.module.ts` (global module providing `ENV`: `useFactory: () => envSchema.parse(process.env)`, exports `ENV`; not re-pasted but working).

`src/prisma/prisma.service.ts`

```ts
import {
  Inject,
  Injectable,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { PrismaPg } from '@prisma/adapter-pg';

import { ENV, type Env } from '../config/env.js';
import { PrismaClient } from '../generated/prisma/client.js';

@Injectable()
export class PrismaService
  extends PrismaClient
  implements OnModuleInit, OnModuleDestroy
{
  constructor(@Inject(ENV) env: Env) {
    super({ adapter: new PrismaPg({ connectionString: env.DATABASE_URL }) });
  }

  async onModuleInit() {
    await this.$connect();
  }

  async onModuleDestroy() {
    await this.$disconnect();
  }
}
```

`src/prisma/prisma.module.ts`

```ts
import { Global, Module } from '@nestjs/common';

import { PrismaService } from './prisma.service.js';

@Global()
@Module({
  providers: [PrismaService],
  exports: [PrismaService],
})
export class PrismaModule {}
```

`src/app.module.ts`

```ts
import { Module } from '@nestjs/common';
import { APP_FILTER, APP_GUARD, APP_PIPE } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { LoggerModule } from 'nestjs-pino';
import { ZodValidationPipe } from 'nestjs-zod';
import { randomUUID } from 'node:crypto';

import { AllExceptionsFilter } from './common/all-exceptions.filter.js';
import { AppConfigModule } from './config/config.module.js';
import { ENV, Env } from './config/env.js';
import { HealthModule } from './health/health.module.js';
import { PrismaModule } from './prisma/prisma.module.js';

@Module({
  imports: [
    AppConfigModule,
    LoggerModule.forRootAsync({
      inject: [ENV],
      useFactory: (env: Env) => ({
        pinoHttp: {
          level: env.LOG_LEVEL,
          genReqId: (req, res) => {
            const id = (req.headers['x-request-id'] as string) ?? randomUUID();
            res.setHeader('x-request-id', id);
            return id;
          },
          redact: ['req.headers.authorization', 'req.headers.cookie'],
          transport:
            env.NODE_ENV === 'development'
              ? { target: 'pino-pretty' }
              : undefined,
        },
      }),
    }),
    ThrottlerModule.forRoot([{ ttl: 60_000, limit: 100 }]),
    PrismaModule,
    HealthModule,
  ],
  providers: [
    { provide: APP_FILTER, useClass: AllExceptionsFilter },
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_PIPE, useClass: ZodValidationPipe },
  ],
})
export class AppModule {}
```

`src/main.ts`

```ts
import { NestFactory } from '@nestjs/core';
import helmet from 'helmet';
import { Logger } from 'nestjs-pino';

import { AppModule } from './app.module.js';
import { ENV, Env } from './config/env.js';

async function bootstrap() {
  const app = await NestFactory.create(AppModule, { bufferLogs: true });

  app.useLogger(app.get(Logger));
  app.use(helmet());
  app.enableCors({ origin: false });
  app.setGlobalPrefix('api', { exclude: ['health/live', 'health/ready'] });
  app.enableShutdownHooks();

  const env = app.get<Env>(ENV);
  await app.listen(env.PORT);
}

await bootstrap();
```

`src/common/all-exceptions.filter.ts`

```ts
import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Request, Response } from 'express';

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const res = ctx.getResponse<Response>();
    const req = ctx.getRequest<Request>();

    const isHttp = exception instanceof HttpException;
    const status = isHttp
      ? exception?.getStatus()
      : HttpStatus.INTERNAL_SERVER_ERROR;
    const body = isHttp ? exception?.getResponse() : null;

    if (status >= 500) this.logger.error(exception);
    res.status(status).json({
      statusCode: status,
      error:
        typeof body === 'object' && body !== null
          ? body
          : { message: body ?? 'Internal server error' },
      path: req.url,
      requestId: req.id,
    });
  }
}
```

`src/health/prisma.health.ts`

```ts
import { Injectable } from '@nestjs/common';
import { HealthIndicatorService } from '@nestjs/terminus';

import { PrismaService } from '../prisma/prisma.service.js';

@Injectable()
export class PrismaHealthIndicator {
  constructor(
    private readonly healthIndicatorService: HealthIndicatorService,
    private readonly prisma: PrismaService,
  ) {}

  async isHealthy(key: string) {
    const indicator = this.healthIndicatorService.check(key);
    try {
      await this.prisma.$queryRaw`SELECT 1`;
      return indicator.up();
    } catch {
      return indicator.down({ message: 'Database unreachable' });
    }
  }
}
```

`src/health/health.module.ts`

```ts
import { Module } from '@nestjs/common';
import { TerminusModule } from '@nestjs/terminus';

import { HealthController } from './health.controller.js';
import { PrismaHealthIndicator } from './prisma.health.js';

@Module({
  imports: [TerminusModule],
  controllers: [HealthController],
  providers: [PrismaHealthIndicator],
})
export class HealthModule {}
```

`src/health/health.controller.ts`

```ts
import { Controller, Get } from '@nestjs/common';
import { HealthCheck, HealthCheckService } from '@nestjs/terminus';

import { PrismaHealthIndicator } from './prisma.health.js';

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

  // Readiness: "can I serve users?" Includes the database check.
  @Get('ready')
  @HealthCheck()
  ready() {
    return this.health.check([() => this.prismaHealth.isHealthy('database')]);
  }
}
```

`prisma/seed.ts` (upserts the admin by email; inserts 5 products only if the Product table is empty)

```ts
import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import bcrypt from 'bcryptjs';

import { PrismaClient } from '../src/generated/prisma/client.js';

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
});

async function main() {
  const email = process.env.SEED_ADMIN_EMAIL;
  const password = process.env.SEED_ADMIN_PASSWORD;
  if (!email || !password) {
    throw new Error(
      'SEED_ADMIN_EMAIL and SEED_ADMIN_PASSWORD must be set in .env',
    );
  }

  const passwordHash = await bcrypt.hash(password, 12);
  await prisma.user.upsert({
    where: { email },
    update: {},
    create: { email, passwordHash, role: 'ADMIN' },
  });

  if ((await prisma.product.count()) === 0) {
    await prisma.product.createMany({
      data: [
        {
          name: 'Wireless Mouse',
          description: 'Ergonomic 2.4 GHz mouse',
          priceCents: 1999,
          stock: 50,
        },
        {
          name: 'Mechanical Keyboard',
          description: 'Tenkeyless, brown switches',
          priceCents: 7999,
          stock: 25,
        },
        {
          name: 'USB-C Hub',
          description: '7-in-1 hub with HDMI',
          priceCents: 3499,
          stock: 40,
        },
        {
          name: 'Laptop Stand',
          description: 'Adjustable aluminium stand',
          priceCents: 2999,
          stock: 30,
        },
        {
          name: 'Webcam 1080p',
          description: 'Full HD webcam with microphone',
          priceCents: 4999,
          stock: 0,
        },
      ],
    });
  }

  console.log('Seed complete');
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
```

`package.json`: only `start:dev` was changed by me to `nest start --watch --env-file=.env`. Packages were added by npm commands (full file not re-pasted this session). Other root files: `PROJECT_GUIDE.md`, `test/`, `vitest.config.ts`, `vitest.config.e2e.ts`, `.oxlintrc.json`, `.prettierrc`, `nest-cli.json`, `tsconfig.json`, `tsconfig.build.json`.

## Known setup issues and decisions

- `nestjs-zod@5.5.0` declares peers for Nest 10/11 only; `.npmrc` handles it. If it fails at runtime, fall back to a custom `ZodValidationPipe` (`PipeTransform` using `schema.safeParse`, throwing `BadRequestException`) per route and remove the `APP_PIPE` provider.
- `TerminusModule` is a **named** import. Terminus 12: a thrown error inside an indicator no longer gives 503; indicators must return `indicator.down(...)`.
- If `import helmet from 'helmet'` errors, add `"esModuleInterop": true` to tsconfig. If `express` types are missing: `npm i -D @types/express`.
- Prisma 7: needs the `PrismaPg` driver adapter, an ESM project, `prisma.config.ts` for the datasource URL, and a manual `npx prisma generate`.

## Next action for the new session

1. Say I'm on **Step 2, part 9 (seed) to finish**, and ask me only: did `npx prisma db seed` print `Seed complete`, and did `/health/ready` show the database as `up`? (If I say yes, mark Step 2 done.)
2. Then start **Step 3: Auth.** Suggested plan, delivered as complete files with few round-trips: install `@nestjs/jwt` (and a passport-free JWT guard, or `@nestjs/passport` + `passport-jwt` after checking Nest 12 compatibility in the docs); add `JWT_SECRET` and `JWT_EXPIRES_IN` to `env.ts` and `.env`; `UsersModule`/`AuthModule`; `POST /api/auth/signup` and `POST /api/auth/login` (zod DTOs via nestjs-zod, bcryptjs hashing, email uniqueness error handling); a global `JwtAuthGuard` with a `@Public()` decorator; a `RolesGuard` with `@Roles('ADMIN')`; `GET /api/auth/me`; curl tests for each.
