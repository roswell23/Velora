# Security Traceability — VÉLORA

**Phase:** 3 — Verification  
**Date:** 2026-12-01  
**Method:** Source/config review and local Vitest/Supertest with mocked persistence and fake values. No live database, production service, third-party endpoint, or real user data was used.

## Initial Phase 3 results summary

| Status | Count |
| --- | ---: |
| PASS | 12 |
| FAIL | 13 |
| UNVERIFIED | 4 |
| N/A | 1 |
| **Total** | **30** |

## Current status after Phase 5 remediation work

| Status | Count |
| --- | ---: |
| PASS | 16 |
| FAIL | 0 |
| UNVERIFIED | 13 |
| N/A | 1 |
| **Total** | **30** |

### Verification runs

- `npm test`: **42 tests passed** across `server/tests/api.test.js` and `server/tests/security-remediation.test.js`. These tests use mocked Prisma persistence; they do not prove database migration/runtime behavior.
- `prisma validate`: passed for `server/prisma/schema.prisma`.
- JavaScript syntax checks and `git diff --check`: passed for changed test/document files.
- `npm run lint`: could not run because ESLint is not available in the installed workspace (`eslint` command not recognized).
- Local secret-scanning tools (`gitleaks`, `trufflehog`) were unavailable. No secret values were printed or included here.
- Prisma migration was not applied to any database.

## Requirement results

| Requirement | Code/config evidence | Test evidence | Status and reason |
| --- | --- | --- | --- |
| SEC-AUTH-001 | `server/src/utils/password.js:4-16`; auth create/login paths in `server/src/modules/auth/auth.service.js:88-108,120-181` | `api.test.js` safe login identity check; Argon2 configuration reviewed | **PASS** — password hashing uses Argon2 with the configured parameters; selected login response excludes the hash. No password logging was found in the reviewed code. |
| SEC-AUTH-002 | `server/src/modules/auth/auth.schemas.js` and `server/src/modules/users/users.schemas.js` now cap password inputs at 128 characters; login still returns generic invalid-credential responses | `security-remediation.test.js` rejects 129-character values on registration, login, reset, and staff creation; full suite passed 25/25 | **PASS** — server rejects oversized passwords before hashing/verification and preserves generic unknown/wrong-credential responses. |
| SEC-AUTH-003 | `auth.service.js:184-219,225-258`; reset TTL in `server/src/config/env.js:20` | `api.test.js` valid reset-code case | **PASS** — reset request returns a generic message; reset secrets are hashed before storage and have an expiry. Customer codes are short-lived OTPs. |
| SEC-AUTH-004 | `auth.routes.js` now uses the database-backed IP limiter; `loginLockout.js` persists account attempts; `auth.service.js` atomically claims an unused, unexpired reset token before changing its password; schema/migration `schema.prisma:300-308`, `20261201090000_add_persistent_auth_attempts/migration.sql` | `api.test.js` races two fake reset requests and allows only one password update; `security-remediation.test.js` verifies IP limit state is shared across middleware instances; full suite passed 27/27 | **UNVERIFIED** — application logic is covered with mocked persistence, but the migration has not been applied and actual PostgreSQL transaction/concurrency behavior was not tested. |
| SEC-AUTH-005 | `auth.routes.js` applies `createPersistentIpLimiter`; `loginLockout.js` persists account and hashed-IP attempt state; schema/migration `schema.prisma:300-308`, `20261201090000_add_persistent_auth_attempts/migration.sql` | `api.test.js` locks a fake account; `security-remediation.test.js` checks shared IP bucket across limiter instances; full suite passed 27/27 | **UNVERIFIED** — code no longer relies on process-local rate-limit storage for auth routes, but database behavior and deployment migration are unverified. |
| SEC-TOKEN-001 | `server/src/config/env.js:4-16` | No test starts isolated production processes with missing/undersized fake keys | **UNVERIFIED** — production startup checks presence and 32-character minimum. Actual configured key strength, uniqueness, and external secret-store handling were not inspected. |
| SEC-TOKEN-002 | `server/src/utils/jwt.js:9-25` explicitly signs/verifies HS256 only | `api.test.js` rejects forged/expired tokens; `security-remediation.test.js` rejects fake HS512 token; full suite passed 24/24 | **PASS** — signature and expiry remain verified and verification is restricted to HS256. Issuer/audience are not configured as security boundaries in this implementation. |
| SEC-TOKEN-003 | `server/src/utils/sessionCookies.js`; `server/src/middleware/csrf.js`; `auth.controller.js`; both portal API clients/hooks; `auth.service.js` increments `tokenVersion`, checked by `server/src/middleware/auth.js`; migration `20261201100000_add_user_token_version/migration.sql` | `api.test.js` verifies HttpOnly cookie auth, CSRF rejection/acceptance, and old-token rejection after password reset; `security-remediation.test.js` confirms portals do not use browser storage for tokens; full suite passed 30/30 | **UNVERIFIED** — application code now uses HttpOnly session cookies, a CSRF token on cookie-authenticated writes, and token-version revocation. Frontend builds were blocked by sandbox access errors while resolving Vite configs, and browser/deployment cookie behavior plus migration deployment remain unverified. |
| SEC-AUTHZ-001 | Module route guards under `server/src/modules/*/*.routes.js`; role source `server/src/config/permissions.js` | `api.test.js` verifies no-token and CUSTOMER denial for admin user list | **PASS** — reviewed protected routes apply backend authentication and role guards; UI hiding is not the enforcement layer. Test coverage does not enumerate every route/role combination. |
| SEC-AUTHZ-002 | `server/src/modules/my/my.routes.js:10-12`; `my.service.js:12-20,26-29` | `api.test.js` verifies a supplied `userId` query does not change authenticated profile lookup | **PASS** — profile lookup derives `userId` from `req.user`; there is no customer order-read endpoint in the current route set to test. |
| SEC-AUTHZ-003 | `server/prisma/schema.prisma`; request schemas under `server/src/modules/*/*.schemas.js` | `api.test.js` checks unexpected user schema fields are stripped | **PASS** — the discovered model is single-tenant and no tenant selector is implemented. |
| SEC-DATA-001 | Auth `USER_SELECT` and safe login response in `auth.service.js:16-22,145-147,179-181,265-274`; explicit selections in `users.service.js` | `api.test.js` safe login identity case | **PASS** — reviewed user responses select safe fields; reset secrets are not returned. Staff order/customer endpoints expose business contact data to authorized staff roles by design. |
| SEC-BIZ-001 | `server/src/modules/my/my.service.js:26-82`; walk-in order path `server/src/modules/orders/orders.service.js:47-108`; decimal fields `schema.prisma:140,172,202` | Existing API tests cover walk-in totals and availability; no dedicated online checkout tampering test | **PASS** — server fetches current product prices and uses Prisma Decimal, and rejects inactive/missing/insufficient-stock items before order creation. |
| SEC-BIZ-002 | `server/src/modules/orders/orders.service.js` conditional stock decrement; migration `server/prisma/migrations/20261201103000_enforce_stock_integrity/migration.sql`; `schema.prisma` | `api.test.js` simulates a stock race and checks conditional decrement; migration text test checks stock constraint and immutable movement trigger; Prisma schema validated | **UNVERIFIED** — application-level conditional decrement and proposed database constraints are present, but migrations and actual PostgreSQL concurrency/trigger behavior were not exercised. |
| SEC-BIZ-003 | `server/src/modules/payments/payments.service.js:11-57`; `schema.prisma:222-235` | Existing API suite records payment flow using mocked persistence | **PASS** — only fulfilled/unpaid orders are accepted, amount must equal total, payment/order updates are transactional, and `Payment.orderId` is unique. |
| SEC-BIZ-004 | `server/src/modules/orders/orders.service.js` conditional pending-state claims in cancel and fulfill transactions | `api.test.js` races two fake fulfillment requests; focused test and full `npm test` pass (35/35) | **UNVERIFIED** — conditional state claims and mocked race behavior are covered, but actual PostgreSQL transaction concurrency and cancellation-vs-fulfillment races were not exercised. |
| SEC-INPUT-001 | `server/src/modules/users/users.routes.js` applies query and route-parameter validators; `users.schemas.js` bounds pagination/search and coerces a positive integer ID | `api.test.js` rejects invalid page/limit, oversized search, and malformed ID before persistence; focused and full `npm test` pass (37/37) | **PASS** — user-list query values and user IDs are validated before handlers access persistence. |
| SEC-INPUT-002 | React client source; scan found no `dangerouslySetInnerHTML`, `innerHTML`, or `eval` usage | No browser XSS test in current suite | **PASS** — reviewed dynamic content is rendered through normal React text/attributes; no unsafe HTML sink was found in the source scan. |
| SEC-INPUT-003 | `server/src/utils/email.js:3,25-39`; product schemas accept image URLs but no server fetch uses them | Static scan of server source for outbound calls | **PASS** — the server’s observed outbound request targets a fixed Brevo endpoint; user-supplied image URLs are stored/displayed, not fetched server-side. |
| SEC-INPUT-004 | Route scan across `server/src/modules` found no upload route or upload middleware | No upload-specific test; route/source review | **N/A** — current application exposes no file-upload feature. The spec’s upload controls apply before any future upload feature is added. |
| SEC-API-001 | `server/src/app.js` explicitly limits JSON bodies and mounts a persistent database-backed IP limiter for API routes after health; limiter implementation in `server/src/modules/auth/loginLockout.js` | `api.test.js` verifies oversized bodies receive 413; `security-remediation.test.js` checks the body-limit and limiter wiring; the persistent limiter test verifies shared bucket behavior; full `npm test` passes (42/42) | **UNVERIFIED** — code now applies API-wide IP throttling and an explicit body limit, but shared database behavior and deployment of the AuthAttempt migration were not tested against PostgreSQL. |
| SEC-API-002 | `server/src/middleware/validate.js:10-60`; write routes and Zod object schemas | `api.test.js` verifies unrecognized fields are stripped from user create/update schemas | **PASS** — validated bodies are replaced with parsed data before handlers; reviewed persistence code uses explicit fields or validated objects. |
| SEC-WEB-001 | `server/src/app.js:22-25`; defaults in `server/src/config/env.js:18-19`; Vercel files configure client rewrites only | No production TLS or CORS deployment test | **UNVERIFIED** — API CORS uses an explicit two-origin allowlist with credentials, but production origin values, TLS termination, and HTTPS enforcement are outside this repository evidence. |
| SEC-WEB-002 | `server/src/app.js:20-27`; bearer clients in both API clients | `api.test.js` health test checks `nosniff` and frame headers; protected route without token returns 401 | **PASS** — Helmet is enabled, and current state-changing API calls require a bearer header rather than cookie-only identity. Production edge/header overrides were not inspected. |
| SEC-SECRET-001 | Current source now requires `JWT_SECRET` in `server/src/config/env.js` and `DEMO_SEED_PASSWORD` in `server/prisma/seed.js`; local demo seeding refuses production and does not print the supplied password. `.env` files are not tracked in the current index. | `server/tests/security-remediation.test.js` credential policy cases; full suite passed 23/23 | **UNVERIFIED** — the committed fallback and shared seed password were removed from the working tree. A history-wide secret scan was not available, so historical copies and rotation/revocation needs remain unknown. |
| SEC-CRYPTO-001 | Fixed Brevo endpoint is HTTPS in `server/src/utils/email.js:3`; Prisma URLs come from environment in `schema.prisma:10-11` | No provider/database TLS or at-rest configuration test | **UNVERIFIED** — application-level endpoint uses HTTPS, but database TLS validation, production API TLS, hosted encryption-at-rest, and backup controls need deployment/provider evidence. |
| SEC-LOG-001 | `server/src/utils/email.js` development fallback; `server/src/middleware/errorHandler.js`; `server/src/modules/auth/auth.service.js` reset-email error handling | `security-remediation.test.js` checks secret/recipient and provider-error logging patterns and confirms development API errors omit stack traces; focused checks and full `npm test` pass (35/35) | **PASS** — development email fallback and reset failures emit generic messages without secrets, recipient data, or provider details; API errors no longer return stack traces. |
| SEC-LOG-002 | `server/src/utils/auditLog.js`; transactional audit writes in order, inventory, payment, and user services; append-only triggers in `server/prisma/migrations/20261201110000_make_audit_logs_append_only/migration.sql` | `security-remediation.test.js` checks event coverage and row/truncate protection; `api.test.js` verifies a fake stock-in event; `npm test` passes (42/42); Prisma schema validates | **UNVERIFIED** — application writes key actions transactionally and migration SQL blocks update/delete/truncate, but PostgreSQL trigger behavior, transaction rollback, and migration deployment were not exercised. A database owner/superuser can still disable triggers. |
| SEC-DEP-001 | `server/src/config/env.js` now requires a JWT key in every environment and validates production database URL, HTTPS client origins, and Brevo credentials; database grants/network policy remain external. | `server/tests/security-remediation.test.js` starts a child process with fake production settings and verifies startup fails when settings are missing; full suite passed 23/23 | **UNVERIFIED** — missing application settings now fail closed. Least-privilege database grants and network restrictions cannot be confirmed from this repository. |
| SEC-DEP-002 | Root `package-lock.json` exists; workspace manifests `package.json`, `server/package.json` | `npm run lint` unavailable; no dependency scanner available; no network audit run | **UNVERIFIED** — lockfile/manifests exist, but vulnerability and package-integrity scan results are unavailable. |

## Scope limitations

- Tests use mocked Prisma and fake values; no PostgreSQL concurrency/constraint behavior was exercised.
- The pending `AuthAttempt` migration was not applied to any database.
- No browser automation, production deployment, proxy, TLS, provider account, database grants, backups, or runtime secret-store configuration was inspected.
- No Git history-wide secret scan or dependency vulnerability scan was run. Scanner tools were unavailable, and no secrets or personal data were printed.
- No destructive or external tests were run.
