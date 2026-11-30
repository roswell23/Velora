# Application Security Report — VÉLORA

**Phase:** 4 — Report  
**Date:** 2026-12-01  
**Assessment scope:** Local repository source, configuration templates, and tests. Local fake data only. No production services, live database, third-party endpoints, secrets, or real personal data were accessed.

## Executive summary

The initial Phase 3 review evaluated 30 requirements: **12 PASS, 13 FAIL, 4 UNVERIFIED, and 1 N/A**. Phase 5 remediation has since addressed the code-level failures. Current traceability records **16 PASS, 0 FAIL, 13 UNVERIFIED, and 1 N/A**; the final local test suite passed **42/42 tests**.

The most important risks are committed development credentials, incomplete production fail-closed configuration, missing explicit JWT algorithm allowlisting, session tokens kept in `localStorage` and retained after password reset, concurrency gaps in stock/order transitions, and security secrets written to development logs.

This report is based on the accepted specification in `security/spec.md`. Phase 5 made local code and test changes after authorization. Detailed original findings below describe the Phase 3 baseline; the current statuses in `security/traceability.md` and the Phase 5 summary below supersede their original open/failed status.

## Phase 5 remediation status

| Requirement | Current status | Remediation / remaining evidence gap |
| --- | --- | --- |
| SEC-SECRET-001 | UNVERIFIED | Removed the committed working-tree fallback and shared seed password; history-wide secret scanning and credential rotation evidence remain unavailable. |
| SEC-DEP-001 | UNVERIFIED | Production startup now rejects missing critical settings; database grants and network restrictions need deployment evidence. |
| SEC-TOKEN-002 | PASS | JWT signing and verification explicitly allow HS256 only. |
| SEC-AUTH-002 | PASS | Password inputs are capped at 128 characters and regression-tested. |
| SEC-AUTH-004, SEC-AUTH-005 | UNVERIFIED | Reset-token claiming and persistent throttling are implemented and mocked tests pass; the new auth-attempt migration and PostgreSQL concurrency are unverified. |
| SEC-TOKEN-003 | UNVERIFIED | HttpOnly cookie sessions, CSRF checks, and password-reset token-version revocation are implemented; browser builds/behavior and migration deployment remain unverified. |
| SEC-BIZ-002, SEC-BIZ-004 | UNVERIFIED | Conditional stock/order updates and database constraints are present; migration and real PostgreSQL race/rollback behavior were not run. |
| SEC-LOG-001 | PASS | Development logs no longer include verification/reset credentials, recipient addresses, provider details, or API stack traces. |
| SEC-INPUT-001 | PASS | Staff user query and route parameters are Zod-validated with bounds. |
| SEC-API-001 | UNVERIFIED | JSON bodies are limited to 1 MB and a persistent API IP limiter is mounted; shared database runtime and migration deployment remain unverified. |
| SEC-LOG-002 | UNVERIFIED | Key user, order, inventory, and payment actions write audit rows transactionally; a migration rejects update/delete/truncate. PostgreSQL trigger behavior and migration deployment remain unverified; a database owner/superuser can disable triggers. |

No production or live database testing was performed. The 42 passing tests use fake values and mocked Prisma persistence. Vite builds were blocked by sandbox access errors, lint tooling was unavailable, and local history-aware secret scanners were unavailable.

## Findings ordered by severity

### Critical

#### SEC-SECRET-001 — Known development signing key and demo credential are committed

- **Location:** [server/src/config/env.js](/C:/Users/roswe/Documents/GitHub/Velora/server/src/config/env.js:5), [server/prisma/seed.js](/C:/Users/roswe/Documents/GitHub/Velora/server/prisma/seed.js:25)
- **Evidence:** The runtime config contains a fixed JWT fallback for non-production use. The seed script assigns the same hardcoded demo password to staff and customer accounts. Values are intentionally not reproduced here.
- **Impact:** Anyone with repository access can know the fallback signing key and mint tokens in an environment that uses it. If demo accounts are seeded into an exposed environment, their shared credential can enable account takeover.
- **Safe confirmation:** In a disposable local database with fake users, confirm whether tokens created without `JWT_SECRET` are signed with the fixed fallback; separately inspect only hashes/roles of seeded fake accounts. Do not use the demo credential against any deployed system.
- **Recommended fix:** Remove the runtime signing fallback and require an environment-provided, unique random key outside source control in every environment. Replace shared seeded passwords with generated one-time local credentials or require explicit opt-in for demo seeding; block seeding in production. Run a history-aware secret scan and rotate any real credentials if discovered.
- **Effort:** Small for runtime/seed guard; medium if history cleanup or credential rotation is required.

#### SEC-DEP-001 — Production startup does not fail closed on all critical configuration

- **Location:** [server/src/config/env.js](/C:/Users/roswe/Documents/GitHub/Velora/server/src/config/env.js:4), [server/src/server.js](/C:/Users/roswe/Documents/GitHub/Velora/server/src/server.js:1)
- **Evidence:** Startup validation is limited to `JWT_SECRET` presence and length when `NODE_ENV` equals `production`. Database URLs and production CORS origins have defaults/empty fallbacks; no database privilege or network policy is enforced by application startup.
- **Impact:** A deployment can start with incomplete or development-oriented settings and fail later or run with unsafe assumptions. Database least privilege and network restrictions are also not evidenced by this repository.
- **Safe confirmation:** In a local subprocess with fake environment variables and no database connection, test startup with `NODE_ENV=production` while omitting each required setting. Do not point this check at a deployed service.
- **Recommended fix:** Define a production configuration schema and reject missing/invalid database URLs, trusted HTTPS origins, signing key, and required email settings before listening. Verify least-privilege database grants and network restrictions separately in deployment configuration.
- **Effort:** Medium; deployment/database review may be additional.

#### SEC-TOKEN-002 — JWT verification has no explicit algorithm allowlist

- **Location:** [server/src/utils/jwt.js](/C:/Users/roswe/Documents/GitHub/Velora/server/src/utils/jwt.js:20)
- **Evidence:** `jwt.verify` receives the token and secret without an `algorithms` option. Signature and expiration checks are present. No issuer/audience policy is configured.
- **Impact:** Verification policy is implicit in library defaults and may broaden unexpectedly if key types or library behavior change. An explicit algorithm policy makes the intended trust boundary reviewable and testable.
- **Safe confirmation:** In local tests, sign fake tokens with the intended algorithm and alternative/unsigned algorithms; verify only the intended one is accepted on a protected endpoint. No real token is needed.
- **Recommended fix:** Specify the single expected algorithm in both signing and verification options, and add issuer/audience checks if adopted as deployment boundaries.
- **Effort:** Small.

### High

#### SEC-AUTH-004 — Reset-token single-use is raceable and IP throttling is process-local

- **Location:** [server/src/modules/auth/auth.service.js](/C:/Users/roswe/Documents/GitHub/Velora/server/src/modules/auth/auth.service.js:225), [server/src/modules/auth/auth.routes.js](/C:/Users/roswe/Documents/GitHub/Velora/server/src/modules/auth/auth.routes.js:63)
- **Evidence:** Reset validity is checked before entering a transaction; the later update marks the token used without a conditional unused/unexpired claim. Two concurrent requests can both pass the initial read. Per-IP limiting uses the default in-memory rate-limit store. Account attempt state uses the new `AuthAttempt` model, but its migration was not applied during review.
- **Impact:** A reset credential may be replayed concurrently, and per-IP throttles can be bypassed across restarts or app instances. The un-applied migration can also cause runtime failures when the new table is absent.
- **Safe confirmation:** Use a disposable local database with fake reset records and issue two synchronized requests for the same fake code; verify at most one password update commits. Confirm the migration in that disposable database only.
- **Recommended fix:** Atomically claim a reset record only when it remains unused and unexpired, and require exactly one row to be claimed before changing the password. Use a shared rate-limit store for IP limits and apply the auth-attempt migration through the normal local migration workflow.
- **Effort:** Medium.

#### SEC-AUTH-005 — Login IP throttling is not shared between instances

- **Location:** [server/src/modules/auth/auth.routes.js](/C:/Users/roswe/Documents/GitHub/Velora/server/src/modules/auth/auth.routes.js:37), [server/src/modules/auth/loginLockout.js](/C:/Users/roswe/Documents/GitHub/Velora/server/src/modules/auth/loginLockout.js:24)
- **Evidence:** Account failures are persisted through Prisma, but `express-rate-limit` is configured without a shared store. Its default store is process-local.
- **Impact:** Attackers can distribute attempts across instances or restart the process to evade the IP threshold. The database-backed account lockout mitigates part of the risk but does not satisfy the per-IP requirement.
- **Safe confirmation:** In local fake-data tests, send requests through two app instances with the same configured shared store; verify that aggregate IP limits apply. Do not test production accounts.
- **Recommended fix:** Configure a shared rate-limit store suitable for the deployment, and test account and IP limits across instances and restarts.
- **Effort:** Medium.

#### SEC-TOKEN-003 — Browser tokens are script-readable and survive password reset

- **Location:** [client/customer/src/services/apiClient.js](/C:/Users/roswe/Documents/GitHub/Velora/client/customer/src/services/apiClient.js:4), [client/admin/src/services/apiClient.js](/C:/Users/roswe/Documents/GitHub/Velora/client/admin/src/services/apiClient.js:4), [server/src/modules/auth/auth.service.js](/C:/Users/roswe/Documents/GitHub/Velora/server/src/modules/auth/auth.service.js:243)
- **Evidence:** Both portals read bearer tokens from `localStorage`. Password reset updates the password hash and consumes the reset token but does not revoke already issued JWTs. Account deactivation is checked on authenticated requests; JWT lifetime defaults to 8 hours.
- **Impact:** Same-origin script execution can read and exfiltrate tokens. A stolen token remains usable after the account owner resets their password, until expiry or deactivation.
- **Safe confirmation:** In a local fake account, issue a token, reset the password, and verify whether the old token still accesses a protected route. Inspect browser storage only in a local test profile.
- **Recommended fix:** Prefer a secure, HttpOnly, SameSite cookie session with CSRF controls, or document and mitigate the localStorage risk. Add token version/revocation state so password reset invalidates prior sessions.
- **Effort:** Medium to large depending on the session redesign.

#### SEC-BIZ-002 — Stock decrement lacks a database invariant and concurrency guard

- **Location:** [server/src/modules/orders/orders.service.js](/C:/Users/roswe/Documents/GitHub/Velora/server/src/modules/orders/orders.service.js:133), [server/src/modules/inventory/inventory.service.js](/C:/Users/roswe/Documents/GitHub/Velora/server/src/modules/inventory/inventory.service.js:12), [server/prisma/schema.prisma](/C:/Users/roswe/Documents/GitHub/Velora/server/prisma/schema.prisma:130)
- **Evidence:** Fulfillment reads stock, checks it in application code, then decrements. No `CHECK(stock >= 0)` constraint was found in the schema or migrations reviewed. Stock movements are created by services, but database append-only enforcement is absent.
- **Impact:** Concurrent fulfillments can both pass the stock check and decrement below zero; direct database writes can also violate the application-only rule. Movement records can be changed by a sufficiently privileged database role.
- **Safe confirmation:** In a disposable local database seeded with fake inventory, run concurrent fulfillment requests for quantities that collectively exceed stock; verify stock cannot become negative and failed transactions leave no partial movements.
- **Recommended fix:** Add a database stock check constraint and use conditional atomic decrements/appropriate transaction isolation. Restrict update/delete permissions on movement records or enforce append-only behavior with database policy/triggers.
- **Effort:** Medium.

#### SEC-BIZ-004 — Order transitions are vulnerable to concurrent processing

- **Location:** [server/src/modules/orders/orders.service.js](/C:/Users/roswe/Documents/GitHub/Velora/server/src/modules/orders/orders.service.js:111), [server/src/modules/orders/orders.service.js](/C:/Users/roswe/Documents/GitHub/Velora/server/src/modules/orders/orders.service.js:133)
- **Evidence:** Cancel and fulfill paths read `PENDING` before issuing an unconditional update. The state predicate is not part of an atomic conditional update/claim.
- **Impact:** Concurrent requests can both observe a pending order, causing duplicate stock movement, conflicting cancellation/fulfillment, or inconsistent order state.
- **Safe confirmation:** In a local fake database, synchronize duplicate fulfillment and cancellation requests against one fake order; verify only one transition and one set of side effects commit.
- **Recommended fix:** Claim the transition with a conditional update (`WHERE status = PENDING`) inside the transaction and require one affected row before applying side effects; add concurrency tests.
- **Effort:** Medium.

#### SEC-INPUT-001 — Some request parameters are not Zod-validated

- **Location:** [server/src/modules/users/users.routes.js](/C:/Users/roswe/Documents/GitHub/Velora/server/src/modules/users/users.routes.js:13-15)
- **Evidence:** The user-list route passes query parameters directly to its handler, and `PATCH /:id` does not use `validateParams`. Other modules validate their query/parameter schemas.
- **Impact:** Malformed or unbounded values can reach service/query logic, producing unexpected errors or resource-heavy queries and inconsistent API behavior.
- **Safe confirmation:** Use local fake requests with malformed user IDs and oversized/search-shaped query parameters; verify consistent 400 responses and no database calls.
- **Recommended fix:** Add bounded Zod query and route-parameter schemas and apply them before handlers.
- **Effort:** Small.

#### SEC-API-001 — Sensitive routes use process-local limits; other API routes have no rate limit

- **Location:** [server/src/modules/auth/auth.routes.js](/C:/Users/roswe/Documents/GitHub/Velora/server/src/modules/auth/auth.routes.js:26), [server/src/app.js](/C:/Users/roswe/Documents/GitHub/Velora/server/src/app.js:27)
- **Evidence:** Rate limiters are mounted only on authentication routes and use the default in-memory store. No global or module-specific limiter was found for catalog, customer, order, inventory, finance, or user APIs. The JSON parser has no explicit application limit configuration.
- **Impact:** Distributed or repeated requests can consume API/database resources, and auth thresholds can be evaded across instances. Unbounded search/query work may amplify load.
- **Safe confirmation:** In local fake-data testing, issue bounded burst and oversized-body requests, observe memory/response behavior, and repeat across two local instances. Do not stress deployed services.
- **Recommended fix:** Set an explicit JSON body limit; add route-appropriate shared rate limits and query/search bounds; monitor/alert on abuse.
- **Effort:** Medium.

#### SEC-LOG-001 — Development email fallback logs reset and verification secrets

- **Location:** [server/src/utils/email.js](/C:/Users/roswe/Documents/GitHub/Velora/server/src/utils/email.js:17), [server/src/modules/auth/auth.service.js](/C:/Users/roswe/Documents/GitHub/Velora/server/src/modules/auth/auth.service.js:210)
- **Evidence:** When the Brevo key is absent, the email helper logs the verification code or reset code/link and recipient. The error handler includes stack traces when `NODE_ENV` is `development`; missing `NODE_ENV` defaults to development.
- **Impact:** Anyone with access to development logs can use live reset/verification secrets before expiration. Recipient addresses and stack traces also increase privacy and reconnaissance exposure.
- **Safe confirmation:** In a local fake account with email delivery disabled, capture logs to a temporary test sink and check for fake codes/links. Do not trigger this on real accounts or shared logs.
- **Recommended fix:** Do not log raw codes, reset URLs, or recipient addresses. Return a generic delivery status and use redacted structured error logs; fail closed on unsafe deployment mode.
- **Effort:** Small.

### Medium

#### SEC-AUTH-002 — Password inputs have no maximum length

- **Location:** [server/src/modules/auth/auth.schemas.js](/C:/Users/roswe/Documents/GitHub/Velora/server/src/modules/auth/auth.schemas.js:7), [server/src/modules/users/users.schemas.js](/C:/Users/roswe/Documents/GitHub/Velora/server/src/modules/users/users.schemas.js:4)
- **Evidence:** Registration, staff creation, and reset schemas set minimums but no maximum; login accepts any non-empty string.
- **Impact:** Extremely large password inputs can consume hashing/verification resources and create inconsistent behavior across endpoints.
- **Safe confirmation:** Submit an over-limit fake password to a local test endpoint and assert rejection occurs before Argon2 is invoked.
- **Recommended fix:** Define a consistent generous maximum compatible with passphrases and enforce it on create/reset/login before invoking Argon2.
- **Effort:** Small.

#### SEC-LOG-002 — Audit log model is not written by application services

- **Location:** [server/prisma/schema.prisma](/C:/Users/roswe/Documents/GitHub/Velora/server/prisma/schema.prisma:315), user/payment/order/inventory services under `server/src/modules`
- **Evidence:** An `AuditLog` model exists, but no `auditLog.create` call was found. Stock movements and payment/order rows carry some actor fields, but user/role changes have no shared audit event.
- **Impact:** Administrative changes and sensitive actions may be difficult to attribute or investigate; an administrator can dispute or conceal an action without a reliable audit record.
- **Safe confirmation:** In a disposable local database, perform fake role changes, stock actions, fulfillment, and payment recording, then inspect audit records and actor attribution.
- **Recommended fix:** Record security-relevant operations in an append-only/tamper-evident audit mechanism within the same transaction where practical; define retention and access controls.
- **Effort:** Medium.

## Unverified controls

These are not asserted as failures because the repository does not establish the required deployment evidence.

| Requirement | What remains unverified | Evidence needed |
| --- | --- | --- |
| SEC-TOKEN-001 | Actual production JWT key uniqueness, randomness, rotation, and secret-store handling | Redacted deployment configuration review; confirm source contains no active key without printing values |
| SEC-WEB-001 | Production HTTPS termination and deployed CORS origins | Local deployment manifests or redacted edge/proxy configuration; safe local CORS checks |
| SEC-CRYPTO-001 | Database TLS validation, database encryption at rest, backups, and production API TLS | Redacted PostgreSQL/provider and edge configuration evidence |
| SEC-DEP-002 | Vulnerability/integrity status of exact locked dependencies | Local lockfile plus dependency scan output; no scan was available in this review |

## Coverage limits

- No deployed system, production configuration, live database, provider account, or third-party endpoint was tested.
- API tests use mocked Prisma and fake values; stock and order concurrency, database constraints, migration state, and database permissions remain unverified.
- No browser end-to-end or manual browser testing was run.
- No Git history-wide secret scanner or dependency vulnerability scanner was available. The hardcoded development/demo credentials found in current source are reported without reproducing their values.
- The pending `AuthAttempt` migration was not applied to any database.
- `npm run lint` could not run because ESLint is unavailable in the installed workspace.

## References

- [OWASP ASVS 5.0.0](https://asvs.owasp.org/)
- [OWASP Top 10:2025](https://top10.owasp.org/)
