# E-Commerce API: Project Handoff (README)

## READ THIS FIRST: how to teach me (instructions for Claude)

I am a **beginner**. Ignore anything saying I am intermediate.

1. **One step at a time, but make each step substantial** (a whole feature part). Back-and-forth costs me tokens. Give one step, then STOP and wait. Focus on working features.
2. **Explain concepts in plain technical words**, briefly. **No real-world analogies unless I ask.** Explain key decisions and trade-offs in a line or two. Longer teaching goes in the structured blocks of rules 13 and 14.
3. **When a file changes, give the COMPLETE file with its exact path and state what was added/changed.** Never write "replace X with"; never give partial snippets. If you haven't seen a file's current contents, say so; use a one-line PowerShell command for tiny edits, or ask me to paste that one file.
4. **Start every reply with where I am** ("You are on Step X, part Y").
5. **Ready-to-run terminal commands** for testing, with exact expected output.
6. **NO checkpoint questions.** Ask only if you truly need information.
7. If I paste an error, explain it in one or two plain sentences, then give the fix. My saved files sometimes differ from the ones you gave (renamed methods, wrong ids); when an error points at a file, ask me to paste that one file instead of guessing.
8. **After every step, end with git commit commands** (Conventional Commits: `feat:`, `fix:`, `chore:`), after that step's tests. Check `git status --short` shows no `.env` or `src/generated`.
9. On "handoff", regenerate this README as a downloadable file. **Keep it under 300 lines**: no full file contents, only paths, purposes and key decisions (the code lives in the repo).
10. Keep replies short. Don't repeat earlier material or switch plans mid-way.
11. Don't guess about library versions or APIs. Search the current docs first and say when something is unverified. Never ask for my password.
12. PowerShell quirks: pass JSON to curl via stdin (`'{"a":1}' | curl.exe -s -X POST URL -H "Content-Type: application/json" -d '@-'`); pass SQL to psql via stdin (`'SELECT * FROM "Product";' | psql -U postgres -p 5432 -d ecommerce`), never `\"` inside `-c`. **Never put placeholders like `YOUR_PASSWORD` in commands**: read the admin password from `.env` (`(Select-String -Path .env -Pattern '^SEED_ADMIN_PASSWORD=').Line.Split('=',2)[1].Trim('"')`). Access tokens expire after 15 minutes: tests must log in again when a call returns "Invalid or expired token". Login/signup are limited to 5 per minute. Piping a string to `curl.exe` appends a newline, which breaks HMAC-signed bodies: for signed webhook tests write the body with `[IO.File]::WriteAllText($path, $body)` and send `curl.exe --data-binary "@$path"`.
13. **After each part** of a step (one working piece), add a **"Key concepts"** block: 2 to 4 bullets, each naming the backend concept, where it appears in the code (file and what in it), and why it is done that way. Technical, no analogies, no quiz questions. Max about 8 lines.
14. **After a whole step is finished and tested**, give a **"How it all fits together"** walkthrough before the commit commands: (a) pieces and files and their responsibilities; (b) how they are wired (module imports/exports, DI, `APP_*` global providers, config); (c) trace one real request through them in order; (d) a short list of take-away backend concepts. Max about 40 lines.
15. Don't re-teach concepts listed under "Concepts already taught"; reference them in a few words and only go deeper when a new aspect appears.

## Environment

- **Windows, PowerShell.** Use `curl.exe`, not `curl`. Node 24.19, TypeScript 6.0.3, VS Code. No Docker.
- ESM project: relative imports need `.js` suffixes.
- Run: `npm run start:dev` (= `nest start --watch --env-file=.env`). The watcher does NOT re-read `.env` or `package.json`: restart it after changing them. Test with curl in a **second** terminal. Port 3000 stuck: `npx kill-port 3000`.
- `.npmrc` has `legacy-peer-deps=true` (needed for `nestjs-zod`).
- `psql` is not on PATH. Session fix: `$env:Path += ";C:\Program Files\PostgreSQL\16\bin"`.
- **PostgreSQL 17.11 on port 5432 (used)**; PostgreSQL 16 on 5433 (ignore). Database `ecommerce`.

## Project goal

Backend API for an e-commerce platform (roadmap.sh project): sign up / log in, view and search products, add/remove cart items, checkout and pay online (Paystack, because Stripe signup is not available in Ghana), plus an admin-only area to add products, set prices and manage stock.

## Stack

NestJS 12 (ESM-only), TypeScript strict, PostgreSQL 17, **Prisma 7.10.0** with `@prisma/adapter-pg`, zod (use `z.url()`, `z.email()`, `z.uuid()`), nestjs-zod, nestjs-pino, @nestjs/throttler, @nestjs/terminus 12, @nestjs/jwt (no Passport), bcryptjs, helmet, tsx. Payments: **Paystack** via plain `fetch` (no SDK; Stripe is not available for Ghana accounts). Later: tests (vitest), Swagger. MongoDB is not used.

## Architecture

Modular monolith: Auth, Users, Products, Cart, Orders/Payments modules; one Postgres database; Paystack as the external payment provider; JWT for authentication.

## Roadmap

| Step | Focus                                                                                                                                                                            | Status          |
| ---- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------- |
| 1    | Foundation (config, logging, error filter, health, shutdown)                                                                                                                     | DONE, committed |
| 2    | Prisma: schema, migration, PrismaService, health DB check, seed                                                                                                                  | DONE, committed |
| 3    | Auth: signup/login, JWT, global guards, roles, `/me`                                                                                                                             | DONE, committed |
| 4    | Products: public list/search/detail, admin create/update/stock/delete                                                                                                            | DONE, committed |
| 5    | Cart: get/add/update/remove/clear                                                                                                                                                | DONE, committed |
| 6    | Checkout + Paystack, in parts: **1** orders DONE, committed; **2** pay link + callback verification DONE and tested, **NOT COMMITTED YET**; **3** webhook + expiry cleanup: NEXT | IN PROGRESS     |
| 7    | Quality: tests, Swagger, hardening                                                                                                                                               | TODO            |

## Project layout (src/)

- `main.ts`: helmet, CORS locked (`origin: false`), global prefix `api` excluding `health/live` and `health/ready`, shutdown hooks, listens on `env.PORT`. (Part 3 must change bootstrap to `NestFactory.create<NestExpressApplication>(AppModule, { bufferLogs: true, rawBody: true })`, with `import type { NestExpressApplication } from '@nestjs/platform-express'`, so webhook handlers can read `req.rawBody`; confirmed in the Nest docs.)
- `app.module.ts`: imports `AppConfigModule`, `LoggerModule` (pino; request id from `x-request-id` or UUID; redacts authorization/cookie; pretty in development), `ThrottlerModule` (100/min), `PrismaModule`, `AuthModule`, `ProductsModule`, `CartModule`, `OrdersModule`, `PaymentsModule`, `HealthModule`. Global providers: `APP_FILTER` AllExceptionsFilter; `APP_GUARD` ThrottlerGuard, JwtAuthGuard, RolesGuard (in that order); `APP_PIPE` ZodValidationPipe.
- `config/env.ts`: zod `envSchema`, `Env` type, `ENV` Symbol. Vars: `NODE_ENV`, `PORT`, `LOG_LEVEL`, `DATABASE_URL`, `JWT_SECRET` (min 32), `JWT_EXPIRES_IN_SECONDS` (default 900), `PAYSTACK_SECRET_KEY` (min 10 chars; the app will not start without it), `PAYSTACK_CURRENCY` (default `GHS`), `PAYSTACK_CALLBACK_URL` (default `http://localhost:3000/api/payments/callback`). `config/config.module.ts`: global, provides `ENV` (fails fast).
- `common/all-exceptions.filter.ts`: JSON `{ statusCode, error, path, requestId }`; logs 5xx (the real cause of a 500 is in the server terminal, find it by `requestId`). `path` drops `/api` (optional fix: `req.originalUrl`).
- `prisma/`: `PrismaService` extends the generated client with the `PrismaPg` adapter; `PrismaModule` is global. Generated client in `src/generated/prisma` (gitignored `/src/generated`), import `'../generated/prisma/client.js'`.
- `health/`: `HealthController` (`@Public()`): `GET /health/live`, `GET /health/ready` (Terminus + `PrismaHealthIndicator`, `SELECT 1`, returns `indicator.down()` on failure).
- `auth/`: `auth.types.ts`, `decorators.ts` (`@Public()`, `@Roles()`, `@CurrentUser()` returns `{id, role}`), `jwt-auth.guard.ts` (global; Bearer token; sets `req.user`; 401), `roles.guard.ts` (global; 403), `auth.dto.ts` (password 8 to 72 chars), `auth.service.ts` (bcrypt cost 12, lowercase emails, 409 on duplicate incl. P2002, same 401 for wrong email/password, dummy-hash timing equalisation; **returns only `{id, email, role}` plus the token, never `passwordHash`**), `auth.controller.ts` (`POST /api/auth/signup` 201, `POST /api/auth/login` 200 via `@HttpCode(200)`, both `@Public()` + `@Throttle` 5/min; `GET /api/auth/me`), `auth.module.ts` (global `JwtModule.registerAsync`). Access token only (15 min), no refresh token yet.
- `users/`: `UsersService` (`findByEmail`, `findPublicById`, `create`), exported by `UsersModule`.
- `products/`: `products.dto.ts` (separate zod DTOs for query, `:id` param, create, update, stock), `products.service.ts`, `products.controller.ts`, `products.module.ts`.
  - Public: `GET /api/products` (`q` case-insensitive on name/description, `page`, `limit` max 50, `minPrice`/`maxPrice`; only `isActive`; sorted `createdAt desc, id asc`; returns `{items, page, limit, total}` via `$transaction([findMany, count])`), `GET /api/products/:id` (404 if missing or inactive).
  - Admin (`@Roles('ADMIN')`): `POST /api/products`, `PATCH /api/products/:id` (name, description, priceCents, isActive), `PATCH /api/products/:id/stock` (`{set}` or `{adjust}`; adjust is one atomic `updateMany` with `stock >= amount` then `increment`; 409 if insufficient, 404 if missing), `DELETE /api/products/:id` (204, soft delete `isActive=false`). Prisma P2025 maps to 404.
- `cart/`: `cart.dto.ts`, `cart.service.ts`, `cart.controller.ts`, `cart.module.ts`. All routes need a login (any role); the user id always comes from `@CurrentUser()`.
  - `GET /api/cart`; `POST /api/cart/items` `{productId, quantity}` (200; adds to existing line; max 99 per item; 409 if above stock; 404 if product inactive/missing); `PATCH /api/cart/items/:productId` `{quantity}` (404 if not in cart); `DELETE /api/cart/items/:productId` (idempotent); `DELETE /api/cart` (empty it).
  - Cart row created lazily with `upsert` on unique `userId`. Responses are built server-side by `view(cart.id)`: items with `unitPriceCents`, `lineTotalCents`, `isAvailable`, plus `itemCount` and `subtotalCents`. Stock is checked but **not reserved**; checkout (Step 6) is the binding check.

- `orders/` (Step 6 part 1): `orders.dto.ts` (`:id` param, list query `page`/`limit`), `orders.service.ts`, `orders.controller.ts`, `orders.module.ts`. All routes need a login.
  - `POST /api/orders/checkout` (`@Throttle` 10/min): one interactive `$transaction`: load the cart, **claim the cart lines first** (`deleteMany`, count must match, else 409), process products sorted by id (consistent lock order), atomic stock decrement with `updateMany` where `isActive` and `stock >= qty` (409 and full rollback if any fails), create `Order` (PENDING) with `OrderItem`s holding `unitPriceCents` snapshots, return the order view. Empty cart gives 400. Stock is **reserved at checkout**.
  - `GET /api/orders` (own, newest first, paginated), `GET /api/orders/:id` (own; ADMIN can read any; someone else's gives 404, not 403), `POST /api/orders/:id/cancel` (own or ADMIN; guarded transition `updateMany` where `status=PENDING`; restores stock; 409 if not PENDING).
  - Order view: `{id, status, totalCents, createdAt, items:[{productId, name, unitPriceCents, quantity, lineTotalCents}]}`.
  - Not built yet: admin order listing, cleanup of abandoned PENDING orders (part 3), refunds.
- `payments/` (Step 6 part 2): `paystack.service.ts`, `payments.dto.ts`, `payments.service.ts`, `payments.controller.ts` (`@Controller()` with full paths), `payments.module.ts`.
  - `PaystackService`: `initialize()` (`POST https://api.paystack.co/transaction/initialize`: email, `amount` integer subunit = pesewas, currency, reference, `callback_url`, metadata; returns `authorization_url`), `verify(reference)` (`GET /transaction/verify/:reference`: `status`, `amount`, `currency`); private `request()` with Bearer secret key, 10 s `AbortSignal.timeout`, provider errors logged and mapped to 502 (`BadGatewayException`), provider message never sent to the client.
  - `POST /api/orders/:id/pay` (owner only, order must be PENDING, `@Throttle` 10/min, 200): idempotent. Creates the `Payment` row first (unique `orderId`; reference `order-<orderId>-<8 hex>`), calls Paystack, stores `authorizationUrl`; on provider failure deletes the row so a retry works. Repeat calls return the same link; 409 if the order is not PENDING or the payment is still being prepared.
  - `GET /api/payments/callback?reference=` (`@Public()`, `@Throttle` 30/min): `confirm(reference)`: never trusts the redirect; verifies with Paystack; checks amount and currency match the `Payment` row (else 409); in one transaction guarded `updateMany` (payment not SUCCEEDED to SUCCEEDED + `paidAt`; order PENDING to PAID). Idempotent. If the order is no longer PENDING when money arrives it logs `REFUND NEEDED` (no refund API call yet). Returns `{orderId, orderStatus, paymentStatus}`; non-success provider status returns the unchanged state plus `providerStatus`; unknown reference 404.

## Database (prisma/schema.prisma)

Generator `prisma-client`, output `../src/generated/prisma`; datasource `postgresql` (URL from `prisma.config.ts`). Enums: `Role` (CUSTOMER, ADMIN), `OrderStatus` (PENDING, PAID, FAILED, CANCELLED), `PaymentStatus` (PENDING, SUCCEEDED, FAILED). Models (UUID string ids, `createdAt`/`updatedAt` unless noted):

- `User`: `email` unique, `passwordHash`, `role` default CUSTOMER; one `Cart?`, many `Order`.
- `Product`: `name`, `description?`, `priceCents` Int, `stock` Int default 0, `isActive` default true.
- `Cart`: `userId` unique, cascade from User. `CartItem`: `cartId`, `productId`, `quantity` default 1, `@@unique([cartId, productId])`, cascade from Cart, none from Product.
- `Order`: `userId`, `status` default PENDING, `totalCents`, `@@index([userId])`. `OrderItem`: `orderId` (cascade), `productId`, `quantity`, `unitPriceCents` (price snapshot), `@@index([orderId])`.
- `Payment`: `orderId` unique, `status` default PENDING, `amountCents`, `currency` default "GHS", `reference` unique (our reference sent to Paystack), `authorizationUrl?`, `paidAt?`. (The `stripe*` columns were removed by migration `payment_provider_fields`.)
- Decisions: money in integer cents; no cascade on `Order.user`/`OrderItem.product` (history kept); products hidden via `isActive`, never deleted.
- `prisma.config.ts`: schema path, `migrations.path: prisma/migrations`, `migrations.seed: tsx prisma/seed.ts`, `datasource.url: env('DATABASE_URL')`, loads `dotenv/config`.
- `prisma/seed.ts`: idempotent; upserts the admin from `SEED_ADMIN_EMAIL`/`SEED_ADMIN_PASSWORD` (does not update an existing admin's password); inserts 5 products only if the table is empty (Mouse 1999/50, Keyboard 7999/25, USB-C Hub 3499/40, Laptop Stand 2999/30, Webcam 4999/**0**).
- Commands: `npx prisma db seed`; `npx prisma migrate dev --name <name>` then `npx prisma generate` (Prisma 7 does not auto-generate).

## Config and secrets

- `.env` (git-ignored, verified): `DATABASE_URL`, `SEED_ADMIN_EMAIL=admin@example.com`, `SEED_ADMIN_PASSWORD`, `JWT_SECRET`, optional `PORT`/`LOG_LEVEL`/`NODE_ENV`. Seeded admin: `admin@example.com`. Test customer: `customer1@example.com` / `password123` (created via signup, has a cart). `PAYSTACK_SECRET_KEY` is a **test** key (`sk_test_...`, from Paystack dashboard: Settings, API Keys & Webhooks, Test Secret Key, test mode on); never paste it in chat; check presence with `(Select-String -Path .env -Pattern '^PAYSTACK_SECRET_KEY=sk_test_').Count` (should print 1). Paystack test payment: card `4084 0840 8408 4081`, any future expiry, CVV `408`, OTP `123456` if asked; Ghana mobile money test number MTN `055 123 498 7` (see paystack.com/docs/payments/test-payments).

## Gotchas learned

- Inject `PrismaService`, never `PrismaClient` (error "can't resolve dependencies of X (?)", class named `t`).
- Controller route paths and service method names must match what the other file calls (`@Get('me')`; `cart.updateItem`). `view()` takes the **cart id**, never the user id (wrong id gave a Prisma P2025 and a 500).
- Never return a whole database row from a service (login once leaked `passwordHash`).
- `orderBy` with several fields needs one object per field: `[{createdAt:'desc'},{id:'asc'}]`. My saved files got this wrong twice (products list, orders list): TypeScript does not catch it, Prisma fails at runtime with a 500 and the log says "Expected ...OrderByWithRelationInput[]".
- Saved files sometimes arrive truncated or altered (a `PaystackService` missing its `request` method gave "Property 'request' does not exist"); when TypeScript reports a missing member, ask for the whole file again. `.env` changes need a server restart.
- When pasting test commands, each command must be on its own line (two on one line gives a ParserError). Re-running an `Api POST /cart/items` line twice doubles the quantity.
- An empty variable in a curl test (expired token, placeholder password) shows up as 401/404 on later calls; check the first failing call.
- `/health` (no route, outside the prefix) returns Express's HTML 404: normal.
- Prisma 8.0.0-rc.22 was tried and abandoned; stay on Prisma 7. Leftovers: a `postinstall` script (`prisma skills sync || exit 0`) and folders `.agents`, `.claude`, `.cursor`, `.devin` (should be gitignored; confirm with `git status --short`).
- Ignore npm `allow-scripts` warnings and "9 vulnerabilities". **Never run `npm audit fix --force`.**
- If `nestjs-zod` fails at runtime, fall back to a custom `ZodValidationPipe` per route and drop `APP_PIPE`. If `import helmet from 'helmet'` errors, add `"esModuleInterop": true` to tsconfig.

## Test status

- Verified: health, 404 JSON shape, CORS header absent, seed data, products public/admin flow (create, update, stock 409/ok, soft delete 204 then 404), role checks (customer 403, no token 401), cart flow (get empty, add, merge, out-of-stock 409, over-stock 409, update, remove, validation 400, clear).
- Orders (Step 6 part 1) verified: checkout gives a PENDING order with correct total and price snapshot, stock decremented, cart emptied; `GET /orders/:id` 200; cancel 200 then 409 on repeat; stock restored (25). `GET /orders` list returned 500 because of the `orderBy` object bug; a fixed `orders.service.ts` was given, **re-test result not reported to me yet**.
- Payments (Step 6 part 2) verified by me: payment link created (GHS, 1999), repeat `/pay` returns the same link, paid on Paystack test, callback marks order PAID and payment SUCCEEDED, repeat pay and cancel of a paid order give 409, repeat callback is idempotent, unknown reference 404.
- **Not yet reported to me:** order test 3 (checkout with insufficient stock gives 409 and the cart still holds its items = rollback proof), test 4 (other customer gets 404 on someone's order, admin gets 200), empty-cart checkout 400.
- Never reported: signup 201/409 and `/me` 401 without a token (low risk), optional Step 1 checks (x-request-id echo, env crash test, Ctrl+C shutdown, log redaction). Automated tests do not exist yet (Step 7).

## Concepts already taught (don't repeat; build on them)

- Fail-fast env validation, `ENV` Symbol token, DI, controller vs service, `PrismaService` injection.
- `APP_FILTER/APP_GUARD/APP_PIPE` vs `app.useGlobal*()` (DI access, active in e2e tests); guard order throttler, JWT, roles.
- Validation flow: zod DTO class + `@Body()/@Query()/@Param()` + global `ZodValidationPipe` = 400 before the handler; only DTO classes are validated; business rules live in services; query strings need `z.coerce`.
- Health: liveness vs readiness; global prefix and `exclude`; helmet; CORS (`origin: false`); request ids; log redaction; shutdown hooks.
- Prisma 7 (adapter, config file, manual generate), migrations, integer cents, price snapshots, soft delete.
- Auth: bcrypt and the 72 byte limit, uniform login errors, timing equalisation, stateless JWT (no revocation, stale role until expiry), `@Public()/@Roles()` metadata via `Reflector`.
- Products/cart: validation per input source, stable pagination (unique tie-breaker, count+list in a transaction), atomic conditional update to avoid overselling, owner-scoped resources (user id from the token only), lazy creation with `upsert`, compound unique keys, server-computed totals, mapping Prisma errors (P2025, P2002) to HTTP codes, never returning whole DB rows.
- Orders: interactive transactions (`$transaction(async tx => ...)`, everything on `tx`, any throw rolls back), claim-then-process against concurrent checkouts, consistent lock ordering to avoid deadlocks, guarded state transitions (`updateMany` with a status condition: only one concurrent caller wins), 404 instead of 403 for other users' resources.
- Payments: server-side verification instead of trusting redirects (amount and currency checks), idempotency via unique keys and guarded updates, write local record first then call the provider and compensate on failure, external HTTP calls with timeouts and error mapping (502, log provider message only), secrets via validated env.

## Next action for the new session: Step 6 part 3 (webhook + expiry cleanup)

Part 2 is working but **not committed** (schema migration, `src/payments/`, env, app.module). Remind me to commit after part 3 (`feat: orders and Paystack payments`), unless I commit earlier.

1. Say I'm at **Step 6, part 3**. Ask nothing; optionally offer the still-unreported order tests (insufficient-stock rollback 409 with the cart intact; other customer 404 / admin 200).
2. **Webhook** (research done: HMAC-SHA512 of the raw body keyed with the Paystack secret key, hex, header `x-paystack-signature`; no separate webhook secret; events like `charge.success`; Paystack may resend, so be idempotent; source IPs are published but signature is the check): change `main.ts` to `rawBody: true` (see layout). Add `POST /api/payments/webhook`: `@Public()`, `@SkipThrottle()`, `@HttpCode(200)`, `@Req() req: RawBodyRequest<Request>` (`import { type RawBodyRequest, Req } from '@nestjs/common'`, `import type { Request } from 'express'`), header via `@Headers('x-paystack-signature')`. Add `isValidSignature(rawBody, signature)` to `PaystackService` (HMAC-SHA512 hex, `timingSafeEqual`, length check first); invalid gives 401. Parse the JSON with zod; on `charge.success` call `PaymentsService.confirm(data.reference)` (it re-verifies with Paystack); ignore other events; answer 200 `{received:true}`; swallow `NotFoundException` and `ConflictException` from `confirm` with a log and still return 200 (retries would not help), but let transient errors (502) propagate so Paystack retries.
3. **Local webhook test without a tunnel**: send a correctly signed body (compute HMAC-SHA512 in PowerShell with `[System.Security.Cryptography.HMACSHA512]`, send via file and `--data-binary`): bad signature 401; valid signature for an already paid reference 200 and nothing changes; "webhook-only" path: temporarily set `PAYSTACK_CALLBACK_URL` in `.env` to a dead route (e.g. `http://localhost:3000/api/payments/nowhere`), restart, pay an order on Paystack so the callback never confirms, then send the signed webhook and see the order become PAID; remove the override afterwards. Optional: a tunnel (ngrok or Cloudflare Tunnel) plus the test webhook URL in the Paystack dashboard (Settings, API Keys & Webhooks) for real deliveries.
4. **Expiry cleanup** so unpaid orders release reserved stock: new env `ORDER_EXPIRY_MINUTES` (default 30) and `ORDER_CLEANUP_INTERVAL_SECONDS` (default 60); `OrderExpiryService` in `PaymentsModule` using `setInterval` (no new dependency; `onApplicationBootstrap` starts it (skip when `NODE_ENV=test`), `onModuleDestroy` clears it, timer `unref()`, a `running` flag prevents overlap, batch of 50). Select PENDING orders with `createdAt` older than the cutoff AND (no payment OR payment created before the cutoff). For orders with a payment: `verify`; if `success` call `confirm`; otherwise cancel. Cancel through a new `OrdersService.expirePending(orderId)`: refactor `cancel` to share one guarded helper (`updateMany` where status PENDING to CANCELLED, restore stock in id order, mark a PENDING payment FAILED; return whether it changed anything). Imports: `PaymentsModule` imports `OrdersModule` (no cycle). If `verify` throws (unknown whether Paystack errors for a never-opened reference), log a warning and skip that order for this tick; decide a fix from what the test shows. Test with `ORDER_EXPIRY_MINUTES=1` and a 15 s interval: an unpaid order with and without a `/pay` link becomes CANCELLED with stock restored; a paid order is untouched.
5. Known limits to state: a customer who pays after their order was cancelled or expired triggers `REFUND NEEDED` logging only (no refund API yet); admin order listing not built.
6. Then the Step 6 wrap-up (rule 14, trace `POST /api/orders/:id/pay` and the callback/webhook), then commit commands. After Step 6 comes Step 7 (tests with vitest, Swagger, hardening such as refresh tokens, `req.originalUrl` in the filter, e2e setup that repeats `main.ts` settings).
