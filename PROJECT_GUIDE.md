# E-Commerce API: Project Handoff (README)

## READ THIS FIRST: how to teach me (instructions for Claude)

I am a **beginner**. Ignore anything saying I am intermediate.

1. **One step at a time, but make each step substantial** (a whole feature part). Back-and-forth costs me tokens. Give one step, then STOP and wait. Focus on working features.
2. **Explain concepts in plain technical words**, briefly. **No real-world analogies unless I ask.** Explain key decisions and trade-offs in a line or two. Longer teaching is done in the structured blocks of rules 13 and 14.
3. **When a file changes, give the COMPLETE file with its exact path and state what was added/changed.** Never write "replace X with"; never give partial snippets. If you haven't seen a file's current contents, say so; use a one-line PowerShell command for tiny edits, or ask me to paste that one file.
4. **Start every reply with where I am** ("You are on Step X, part Y").
5. **Ready-to-run terminal commands** for testing, with exact expected output.
6. **NO checkpoint questions.** Ask only if you truly need information.
7. If I paste an error, explain it in one or two plain sentences, then give the fix.
8. **After every step, end with git commit commands** (Conventional Commits: `feat:`, `fix:`, `chore:`), after that step's tests. Check `git status --short` shows no `.env` or `src/generated`.
9. On "handoff", regenerate this README as a downloadable file. **Keep it under 300 lines**: no full file contents, only paths, purposes and key decisions (the code lives in the repo).
10. Keep replies short. Don't repeat earlier material or switch plans mid-way.
11. Don't guess about library versions or APIs. Search the current docs first and say when something is unverified. Never ask for my password.
12. PowerShell quirks: pass JSON to curl via stdin (`'{"a":1}' | curl.exe -s -X POST URL -H "Content-Type: application/json" -d '@-'`); pass SQL to psql via stdin (`'SELECT * FROM "Product";' | psql -U postgres -p 5432 -d ecommerce`), never `\"` inside `-c`.
13. **After each part** of a step (one working piece, e.g. PrismaService or the auth guards), add a **"Key concepts"** block: 2 to 4 bullets, each naming the backend concept, where it appears in the code (file and what in it), and why it is done that way. Technical, no analogies, no quiz questions. Max about 8 lines.
14. **After a whole step is finished and tested**, give a **"How it all fits together"** walkthrough before the commit commands: (a) the pieces and files of the step and what each is responsible for; (b) how they are wired together (module imports/exports, dependency injection, `APP_*` global providers, config); (c) trace one real request through them in order (e.g. `POST /api/auth/login`: throttler guard, JWT guard (public), validation pipe, controller, service, Prisma, response or exception filter); (d) a short list of the take-away backend concepts and technicalities from the step. Max about 40 lines.
15. Don't re-teach concepts listed under "Concepts already taught"; reference them in a few words instead, and only go deeper when a new aspect appears.

## Environment

- **Windows, PowerShell.** Use `curl.exe`, not `curl`. Node 24.19, TypeScript 6.0.3, VS Code.
- ESM project: relative imports need `.js` suffixes.
- Run: `npm run start:dev` (= `nest start --watch --env-file=.env`). The watcher does NOT re-read `.env` or `package.json`: restart it after changing them. Test with curl in a **second** terminal. Port 3000 stuck: `npx kill-port 3000`.
- `.npmrc` has `legacy-peer-deps=true` (needed for `nestjs-zod`).
- `psql` is not on PATH. Session fix: `$env:Path += ";C:\Program Files\PostgreSQL\16\bin"`.
- **PostgreSQL 17.11 on port 5432 (used)**; PostgreSQL 16 on 5433 (ignore). Database `ecommerce`.

## Project goal

Backend API for an e-commerce platform (roadmap.sh project): sign up / log in, view and search products, add/remove cart items, checkout and pay with Stripe, plus an admin-only area to add products, set prices and manage stock.

## Stack

NestJS 12 (ESM-only), TypeScript strict, PostgreSQL 17, **Prisma 7.10.0** with `@prisma/adapter-pg`, zod (use `z.url()`, `z.email()`; chained `z.string().url()` is deprecated), nestjs-zod, nestjs-pino, @nestjs/throttler, @nestjs/terminus 12, @nestjs/jwt (no Passport), bcryptjs, helmet, tsx. Later: Stripe, tests (vitest), Swagger. MongoDB is not used.

## Architecture

Modular monolith: Auth, Users, Products, Cart, Orders/Payments modules; one Postgres database; Stripe as the external service; JWT for authentication.

## Roadmap

| Step | Focus                                                                 | Status          |
| ---- | --------------------------------------------------------------------- | --------------- |
| 1    | Foundation (config, logging, error filter, health, shutdown)          | DONE, committed |
| 2    | Prisma: schema, migration, PrismaService, health DB check, seed       | DONE, committed |
| 3    | Auth: signup/login, JWT, global guards, roles, `/me`                  | DONE, committed |
| 4    | Products: public list/search/detail, admin create/update/stock/delete | TODO (next)     |
| 5    | Cart: add/remove items, stock checks                                  | TODO            |
| 6    | Checkout + Stripe: orders, transactions, webhooks                     | TODO            |
| 7    | Quality: tests, Swagger, hardening                                    | TODO            |

## Project layout (src/)

- `main.ts`: helmet, CORS locked (`origin: false`), global prefix `api` excluding `health/live` and `health/ready`, shutdown hooks, listens on `env.PORT`.
- `app.module.ts`: imports `AppConfigModule`, `LoggerModule` (pino; request id from `x-request-id` or a UUID, redacts authorization/cookie headers; pretty output in development), `ThrottlerModule` (100/min), `PrismaModule`, `AuthModule`, `HealthModule`. Global providers: `APP_FILTER` AllExceptionsFilter; `APP_GUARD` ThrottlerGuard, then JwtAuthGuard, then RolesGuard; `APP_PIPE` ZodValidationPipe.
- `config/env.ts`: zod `envSchema` + `Env` type + `ENV` injection Symbol. Vars: `NODE_ENV`, `PORT`, `LOG_LEVEL`, `DATABASE_URL`, `JWT_SECRET` (min 32), `JWT_EXPIRES_IN_SECONDS` (default 900). `config/config.module.ts`: global module providing `ENV` (`envSchema.parse(process.env)`, fails fast).
- `common/all-exceptions.filter.ts`: catches everything; JSON `{ statusCode, error, path, requestId }`; logs 5xx. (`path` drops `/api`; optional fix: `req.originalUrl`.)
- `prisma/prisma.service.ts`: extends the generated `PrismaClient` with `PrismaPg` adapter built from `DATABASE_URL`, connects/disconnects with module lifecycle. `prisma/prisma.module.ts`: global, exports `PrismaService`.
- `generated/prisma/`: generated client (gitignored via `/src/generated`); import `'../generated/prisma/client.js'`.
- `health/`: `HealthController` (`@Public()`): `GET /health/live` (`{"status":"ok"}`, never checks DB), `GET /health/ready` (Terminus check with `PrismaHealthIndicator` running `SELECT 1`, key `database`). Terminus 12: indicators must return `indicator.down(...)`, throwing no longer gives 503.
- `auth/`:
  - `auth.types.ts` (`AppRole`, `JwtPayload {sub, role}`, `AuthUser {id, role}`, `AuthedRequest`).
  - `decorators.ts`: `@Public()`, `@Roles(...roles)`, `@CurrentUser()` (returns `{id, role}`).
  - `jwt-auth.guard.ts`: global; skips `@Public()`; reads `Authorization: Bearer`; sets `req.user`; 401 on missing/invalid/expired.
  - `roles.guard.ts`: global; 403 if `@Roles` is set and role doesn't match.
  - `auth.dto.ts` (zod DTOs; password 8 to 72 chars), `auth.service.ts` (bcrypt cost 12, lowercased emails, 409 on duplicate email incl. Prisma P2002, same 401 message for wrong email or password, dummy-hash timing equalisation), `auth.controller.ts` (`POST /api/auth/signup`, `POST /api/auth/login` both `@Public()` + `@Throttle` 5/min; `GET /api/auth/me` returns `{id, email, role, createdAt}`), `auth.module.ts` (global `JwtModule.registerAsync`).
  - Access token only (15 min); no refresh token yet.
- `users/`: `UsersService` (`findByEmail`, `findPublicById`, `create`), `UsersModule` exports it.

## Database (prisma/schema.prisma)

Generator `prisma-client`, output `../src/generated/prisma`; datasource `postgresql` (URL comes from `prisma.config.ts`). Enums: `Role` (CUSTOMER, ADMIN), `OrderStatus` (PENDING, PAID, FAILED, CANCELLED), `PaymentStatus` (PENDING, SUCCEEDED, FAILED). Models (all ids are UUID strings, with `createdAt`/`updatedAt` unless noted):

- `User`: `email` unique, `passwordHash`, `role` default CUSTOMER; has one `Cart?`, many `Order`.
- `Product`: `name`, `description?`, `priceCents` Int, `stock` Int default 0, `isActive` default true.
- `Cart`: `userId` unique (one cart per user), cascade from User. `CartItem`: `cartId`, `productId`, `quantity` default 1, `@@unique([cartId, productId])`, cascade from Cart, no cascade from Product.
- `Order`: `userId`, `status` default PENDING, `totalCents`, `@@index([userId])`. `OrderItem`: `orderId` (cascade), `productId`, `quantity`, `unitPriceCents` (price snapshot), `@@index([orderId])`.
- `Payment`: `orderId` unique, `status` default PENDING, `amountCents`, `stripeSessionId?` unique, `stripePaymentIntentId?` unique.
- Decisions: money in integer cents; no cascade on `Order.user` / `OrderItem.product` so history is kept; products are hidden with `isActive=false`, never deleted.
- `prisma.config.ts`: `schema: prisma/schema.prisma`, `migrations.path: prisma/migrations`, `migrations.seed: tsx prisma/seed.ts`, `datasource.url: env('DATABASE_URL')`, loads `dotenv/config`.
- `prisma/seed.ts`: idempotent; upserts admin from `SEED_ADMIN_EMAIL`/`SEED_ADMIN_PASSWORD`; inserts 5 products only if the table is empty (Mouse 1999 stock 50, Keyboard 7999/25, USB-C Hub 3499/40, Laptop Stand 2999/30, Webcam 4999/**0**). Verified: 1 admin + 5 products.
- Commands: `npx prisma db seed`; `npx prisma migrate dev --name <name>` then `npx prisma generate` (Prisma 7 does not auto-generate).

## Config and secrets

- `.env` (git-ignored, verified) holds `DATABASE_URL`, `SEED_ADMIN_EMAIL=admin@example.com`, `SEED_ADMIN_PASSWORD`, `JWT_SECRET`, optional `PORT`/`LOG_LEVEL`/`NODE_ENV`.
- Seeded admin: `admin@example.com` (password is in `.env`). Customers get created via signup.

## Gotchas learned

- Always inject `PrismaService`, never `PrismaClient` (error "can't resolve dependencies of X (?)" with a class named `t`).
- Controller route decorators must match the path (`@Get('me')`, not `@Get()`).
- `/health` (no route, outside the prefix) returns Express's plain HTML 404: normal.
- Prisma 8.0.0-rc.22 was tried via `prisma init` and abandoned; stay on Prisma 7. Leftovers: a `postinstall` script (`prisma skills sync || exit 0`) in `package.json`, and folders `.agents`, `.claude`, `.cursor`, `.devin` (should be in `.gitignore`).
- Ignore npm `allow-scripts` warnings and "9 vulnerabilities". **Never run `npm audit fix --force`.**
- If `nestjs-zod` fails at runtime, fall back to a custom `ZodValidationPipe` per route and drop the `APP_PIPE` provider.
- If `import helmet from 'helmet'` errors, add `"esModuleInterop": true` to tsconfig. If express types are missing: `npm i -D @types/express`.

## Test status

- Verified: health routes, `/api` 404 JSON shape, CORS header absent, DB health check design, seed data, server boots with auth wired.
- **Not reported to me yet:** signup 201/409, login + `/me` after the `@Get('me')` fix, `/me` without a token (401). Committed anyway.
- **`RolesGuard` is untested** (Step 4's admin routes are its first test: customer token 403, admin 200).
- Skipped optional Step 1 checks: x-request-id echo, env validation crash test, Ctrl+C shutdown, log redaction.

## Concepts already taught (don't repeat; build on them)

- Fail-fast env validation (zod at startup, `ENV` Symbol injection token); controller vs service responsibilities; dependency injection and why `PrismaService` is injected, not `PrismaClient`.
- `APP_FILTER` / `APP_GUARD` / `APP_PIPE` global registration vs `app.useGlobal*()` in `main.ts` (DI access, applies in e2e tests built from `AppModule`); guard order: throttler, JWT, roles.
- Validation flow: zod DTO class (`createZodDto`) + `@Body() dto: Dto` + global `ZodValidationPipe` returns 400 before the handler; only DTO classes are validated (plain `string` params and interfaces are not); business rules stay in services.
- Liveness vs readiness health checks; global prefix and `exclude`; helmet; CORS (`origin: false` = no grant, not "blocked"; curl is unaffected); request ids and log redaction; graceful shutdown hooks.
- Prisma 7 specifics (driver adapter, config file, manual generate); migrations; money as integer cents; price snapshots on order items; soft delete via `isActive`.
- Auth basics: bcrypt hashing and the 72 byte limit, same error for wrong email or password, timing equalisation, stateless JWT access tokens, `@Public()` / `@Roles()` metadata read by guards through `Reflector`.

## Next action for the new session

0. In that first reply, include the missing wrap-up for Steps 2 and 3 once (rule 14 style, concise): how Prisma, config, auth and guards connect, with one traced request (`POST /api/auth/login` and an authenticated `GET /api/auth/me`). From then on follow rules 13 and 14 for every part and step.
1. Say I'm at the start of **Step 4 (Products)**. Ask only whether I want the auth tests re-run first (signup 201/409, login + `/me`, `/me` without token = 401); otherwise proceed.
2. **Step 4 plan** (complete files, few round trips, commit at the end):
   - New `src/products/` module (`products.module.ts`, `products.controller.ts`, `products.service.ts`, `products.dto.ts`), registered in `AppModule`.
   - Public (`@Public()`): `GET /api/products` with zod-validated query `q` (case-insensitive search on name/description), `page`, `limit` (max 50), optional `minPrice`/`maxPrice`; returns `{ items, page, limit, total }`, only `isActive` products. `GET /api/products/:id` (404 if missing or inactive).
   - Admin only (`@Roles('ADMIN')`): `POST /api/products`, `PATCH /api/products/:id` (name, description, `priceCents`, `isActive`), `PATCH /api/products/:id/stock` (set or adjust, never below 0), `DELETE /api/products/:id` (soft delete: `isActive=false`).
   - UUID-validate ids; map Prisma P2025 to 404.
   - curl tests: public list/search/pagination without a token; admin create/update/stock/delete; a customer token (via signup) gets **403** on admin routes; no token gets 401.
   - Then commit: `feat: products module with admin management`.
3. Step 5 (cart) preview: `/api/cart` for the logged-in user (get, add item with quantity, change quantity, remove item, clear), stock validation, one cart per user created lazily.
