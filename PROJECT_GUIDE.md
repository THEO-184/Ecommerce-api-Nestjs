# E-Commerce API: Project Handoff (README)

## READ THIS FIRST: how to teach me (instructions for Claude)

I am a **beginner**. Ignore anything saying I am intermediate.

1. **One small step at a time.** Give one step, then STOP and wait for me to confirm it works or paste an error. Never give several steps at once.
2. **Explain concepts in plain technical words** (what it is, why we need it). Keep it short. **No real-world analogies or scenarios unless I ask.** Explain key decisions and trade-offs briefly. Don't assume I know jargon.
3. **Always give COMPLETE files** when a file changes, with the exact path, so I can replace the whole file. Never give partial snippets or "add this somewhere". If you haven't seen a file's current contents, ask me to paste it instead of guessing.
4. **Start every reply by telling me where I am** ("You are on Step X, part Y").
5. **Give ready-to-run terminal commands** for testing requests, and tell me exactly what output to expect.
6. **NO checkpoint questions.** I said there were too many. Only ask a question if you truly need information from me.
7. If I paste an error, explain what it means in plain words, then give the fix as a complete file.
8. When I say "handoff", regenerate this README with the latest state.
9. Keep replies short and focused. Don't repeat earlier material or switch plans mid-way.
10. Do not guess about library versions or APIs you are unsure of. Search the current docs first, and say when something is unverified.

## Environment

- **Windows, PowerShell (pwsh).** Use `curl.exe` (not `curl`) and PowerShell-compatible commands.
- Node 24.x (24.19.0). TypeScript 6.0.3. ESM-style imports with `.js` suffixes (e.g. `'./config/env.js'`). VS Code.
- Port 3000 stuck? `npx kill-port 3000`.
- Run the app: `npm run start:dev`. Test with curl in a **second** terminal.
- `.npmrc` exists in the project root with `legacy-peer-deps=true` (needed for `nestjs-zod`).

## Project goal

Backend API for an e-commerce platform (roadmap.sh project): sign up / log in, view and search products, add/remove cart items, checkout and pay with Stripe, plus an admin-only area to add products, set prices and manage stock.

## Stack

NestJS **12** (ESM-only), TypeScript (strict), PostgreSQL **17**, Prisma **7.10.0**, zod, nestjs-zod, nestjs-pino, @nestjs/throttler, @nestjs/terminus, helmet. Later: Redis, BullMQ, Stripe, tests (vitest), Swagger. MongoDB is not used for the core (orders/stock need transactions).

## Architecture

Modular monolith: Auth, Users, Products, Cart, Orders/Payments modules, one Postgres database, Stripe as the external service, JWT for authentication.

## Roadmap

| Step | Focus                                                                 | Status                                            |
| ---- | --------------------------------------------------------------------- | ------------------------------------------------- |
| 1    | Foundation (config, logging, error filter, health, graceful shutdown) | **DONE** (optional checks skipped, see below)     |
| 2    | Database with Prisma: schema, migrations, PrismaService, seed         | **IN PROGRESS, at part 4 (DATABASE_URL in .env)** |
| 3    | Auth: signup/login, password hashing, JWT, roles (CUSTOMER/ADMIN)     | TODO                                              |
| 4    | Products: CRUD, search, pagination, admin-only routes                 | TODO                                              |
| 5    | Cart: add/remove items, stock checks                                  | TODO                                              |
| 6    | Checkout + Stripe: orders, transactions, webhooks                     | TODO                                              |
| 7    | Quality: tests, rate limiting, Swagger                                | TODO                                              |

## Step 1 final state (done)

Verified working by my tests:

- `GET /health/live` returns 200, `x-request-id` header, `{"status":"ok"}`.
- `GET /health/ready` returns `{"status":"ok","info":{},"error":{},"details":{}}` (empty because `this.health.check([])` has no checks yet; the DB check is added to that list in Step 2).
- Health routes are **outside** the `/api` prefix. Everything else is under `/api`.
- `GET /api/does-not-exist` returns the custom JSON 404 (`statusCode`, `error`, `path`, `requestId`).
- `GET /health` (outside the prefix, no route) returns Express's plain HTML "Cannot GET". This is normal Nest behavior, not a bug.
- CORS locked down: no `Access-Control-Allow-Origin` header. Later, for a frontend, use a specific origin (e.g. `app.enableCors({ origin: 'http://localhost:5173' })`), not `'*'`.
- Known minor quirk: the error body's `path` drops the `/api` prefix (Nest strips it from `req.url`). Optional later fix: use `req.originalUrl` in the filter.

Optional Step 1 checks I **skipped** (run only if I ask): x-request-id echo test, env validation crash test (`$env:PORT="abc"`), Ctrl+C clean shutdown, Authorization header redaction in logs.

### Verified files (pasted by me this session)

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

`src/common/all-exceptions.filter.ts` (verified; uses `import { Request, Response } from 'express'`, which is fine)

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

`src/health/health.controller.ts` (working, routes `live` and `ready` confirmed)

```ts
import { Controller, Get } from '@nestjs/common';
import { HealthCheck, HealthCheckService } from '@nestjs/terminus';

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
  @HealthCheck()
  ready() {
    return this.health.check([]);
  }
}
```

`src/health/health.module.ts`: verified earlier, imports `TerminusModule` (named import from `@nestjs/terminus`). `src/config/env.ts` and `src/config/config.module.ts` were not pasted, but the app runs with them.

Reference `src/config/env.ts` (as designed; `DATABASE_URL: z.string().url()` is added in Step 2):

```ts
import { z } from 'zod';

export const envSchema = z.object({
  NODE_ENV: z
    .enum(['development', 'production', 'test'])
    .default('development'),
  PORT: z.coerce.number().default(3000),
  LOG_LEVEL: z.enum(['debug', 'info', 'warn', 'error']).default('info'),
});

export type Env = z.infer<typeof envSchema>;
export const ENV = Symbol('ENV');
```

## Step 2 state (in progress)

### PostgreSQL

- Both native PostgreSQL 16 and 17 run. **PostgreSQL 17.11 is on port 5432 (USE THIS)**. PostgreSQL 16 is on port 5433 (ignore).
- Database `ecommerce` **already exists** on port 5432.
- `psql` not on PATH. Current session fix: `$env:Path += ";C:\Program Files\PostgreSQL\16\bin"` (the 16 client can connect to the 17 server). Permanent: `[Environment]::SetEnvironmentVariable("Path", [Environment]::GetEnvironmentVariable("Path","User") + ";C:\Program Files\PostgreSQL\16\bin","User")`, then reopen the terminal.
- Connect: `psql -U postgres -p 5432 -d ecommerce`.

### Prisma install (important history)

- `npx prisma init` pulled **Prisma 8.0.0-rc.22** (a release candidate). Its `init` did not create `prisma/schema.prisma`, and generated a `prisma.config.ts` using `definePrismaConfig` (Prisma 8 API, undocumented in what I found). I **switched to Prisma 7** because it is documented.
- Installed: `prisma@7.10.0` (dev, via `prisma@prev`), `@prisma/client@7`, `@prisma/adapter-pg@7`, `pg`, `dotenv`, `@types/pg`. `npx prisma --version` shows 7.10.0 for both `prisma` and `@prisma/client`. (First `npm install` of Prisma was slow/hanging; network was fine.)
- `prisma.config.ts` (project root) was **replaced with the Prisma 7 version** and loads without error:

```ts
import 'dotenv/config';
import { defineConfig, env } from 'prisma/config';

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
  },
  datasource: {
    url: env('DATABASE_URL'),
  },
});
```

- Prisma 7 requires a **driver adapter** (`@prisma/adapter-pg`) and ESM (`"type": "module"` in `package.json`; not yet re-verified).
- Leftovers from the Prisma 8 `init`, harmless: a `"postinstall": "prisma skills sync || exit 0"` script in `package.json`, and folders `.agents`, `.claude`, `.cursor`, `.devin` (AI-tool skill files). Can be removed later if I want.
- npm warnings to ignore for now: `allow-scripts` notices for `@prisma/engines` and `prisma`; "9 vulnerabilities". **Do NOT run `npm audit fix --force`.**
- To verify at some point: that `package.json` lists `prisma` and `@prisma/client` at `^7.x` (not 8 rc).

### Immediate next action (pending on me)

1. I add this line to `.env` (real password, keep existing lines): `DATABASE_URL="postgresql://postgres:YOUR_PASSWORD@localhost:5432/ecommerce"` (if my password has special characters like `@ # / %`, help me URL-encode them). Don't ask me to paste the password.
2. I confirm `.env` is git-ignored: `Select-String -Path .gitignore -Pattern "^\.env"` should print a line. If not, give me a complete `.gitignore`.

### Then, remaining Step 2 parts (one at a time)

1. Create `prisma/schema.prisma` (Prisma 7 style: `generator client { provider = "prisma-client"  output = "../generated/prisma" }` and `datasource db { provider = "postgresql" }`; decide the output folder and add it to `.gitignore`), with the initial models.
2. Add `DATABASE_URL: z.string().url()` to `src/config/env.ts`.
3. First migration: `npx prisma migrate dev --name init`, then `npx prisma generate`.
4. `PrismaService` (using `PrismaPg` adapter) and `PrismaModule` (global), connect/disconnect on app lifecycle.
5. Add the database check to `/health/ready` (Terminus Prisma/DB indicator; `info` and `details` will then show it).
6. Seed script.

## Other project files seen in the root

`PROJECT_GUIDE.md`, `test/`, `vitest.config.ts`, `vitest.config.e2e.ts`, `.oxlintrc.json`, `.prettierrc`, `nest-cli.json`, `tsconfig.json`, `tsconfig.build.json`. `package.json` script `start:dev` should be `nest start --watch --env-file=.env`.

## Known setup issues and decisions

- `nestjs-zod@5.5.0` declares peers for Nest 10/11 only, installed with legacy peer deps (`.npmrc` now exists). If nestjs-zod fails at runtime, fall back to a small custom `ZodValidationPipe` (a class implementing `PipeTransform` that calls `schema.safeParse` and throws `BadRequestException`) used per route, and remove the `APP_PIPE` provider.
- `TerminusModule` is a **named** import: `import { TerminusModule } from '@nestjs/terminus';`.
- If `import helmet from 'helmet'` errors, add `"esModuleInterop": true` to tsconfig `compilerOptions`. If `express` types are missing: `npm i -D @types/express`.
- Stack Builder (Postgres installer extra) is not needed.

## Concepts already covered (re-explain simply only if I ask)

Fail-fast env validation; controller vs service; `ENV` Symbol injection token; `APP_FILTER/APP_GUARD/APP_PIPE` global registration; live vs ready; helmet; CORS; global prefix and `exclude`; shutdown hooks; request IDs; log redaction; dependency injection (`HealthCheckService` comes from `TerminusModule`, no custom service needed); `main.ts` line by line.

## Next action for the new session

1. Greet me briefly, say I'm on **Step 2, part 4 (DATABASE_URL in .env)**, and ask only whether I've added the `DATABASE_URL` line and whether the `.gitignore` check printed `.env`.
2. Then continue with the Step 2 list above, one step at a time, starting with `prisma/schema.prisma`. Search the current Prisma 7 docs before writing any Prisma code.
