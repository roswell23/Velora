# Security Discovery — VÉLORA

**Phase:** 1 — Discovery  
**Date:** 2026-12-01  
**Scope:** Local repository source and checked-in configuration only. No live service, production environment, database, secrets, or user records were accessed.

## 1. System and technology

- **Customer storefront:** React, Vite, JavaScript, browser `localStorage`; `client/customer`.
- **Staff ERP portal:** React, Vite, JavaScript, browser `localStorage`; `client/admin`.
- **API:** Node.js ES modules, Express, Zod validation; `server/src`.
- **Persistence:** Prisma ORM and PostgreSQL. Project documentation identifies Neon as the hosted database; whether this checkout is connected to a live Neon project is unverified.
- **Authentication/security libraries:** `jsonwebtoken`, Argon2, Helmet, CORS, and `express-rate-limit`.
- **Tests:** Vitest and Supertest (`server/tests/api.test.js`).
- **Frontend deployment configuration:** Both client folders include Vercel rewrite configuration. Backend hosting and deployment pipeline are not identified in the inspected files.

## 2. Entry points and exposed functionality

The API is mounted under `/api` in `server/src/app.js`. `server/src/server.js` starts the Express listener. The source exposes the following HTTP routes:

| Area | Routes | Access surface |
| --- | --- | --- |
| Health | `GET /api/health` | Public |
| Authentication | `POST /api/auth/register/send-code`, `/register`, `/login`, `/staff-login`, `/forgot-password`, `/reset-password`; `GET /api/auth/me` | Public auth actions; `/me` authenticated |
| Categories | `GET /api/categories` | Public |
| Products | `GET /api/products`, `/best-sellers`, `/:id`; `GET /manage`, `POST /`, `PUT /:id`, `DELETE /:id` | Catalog reads public; management requires staff roles |
| Customers | `GET /api/customers`, `POST /api/customers`, `PUT /:id` | Authenticated staff; writes limited to ADMIN/SALES |
| Customer self-service | `GET /api/my/profile`, `POST /api/my/orders` | CUSTOMER role |
| Orders | `GET /api/orders`, `POST /api/orders`, `POST /:id/cancel`, `POST /:id/fulfill` | Authenticated staff; create ADMIN/SALES; cancel/fulfill ADMIN |
| Inventory | `POST /api/inventory/stock-in`, `GET /api/inventory/movements` | Authenticated; stock-in ADMIN/INVENTORY; movements ADMIN/INVENTORY/FINANCE |
| Payments | `POST /api/payments` | ADMIN/FINANCE |
| Finance | `GET /api/finance/dashboard` | ADMIN/FINANCE |
| Users | `GET /api/users`, `POST /api/users`, `PATCH /api/users/:id` | ADMIN |

No file-upload, webhook, scheduled-job, or background-worker entry point was found in the inspected application source. This is a source-discovery result, not confirmation about external infrastructure.

## 3. Roles

The backend defines `CUSTOMER`, `ADMIN`, `SALES`, `INVENTORY`, and `FINANCE` in `server/src/config/permissions.js`. Staff API route guards are applied in each module's route file. Role-specific route behavior is summarized above; exact authorization and ownership behavior will be assessed in later phases.

## 4. Sensitive data identified in source/schema

- **Identity/contact:** user/customer name, email, phone, delivery address.
- **Credentials/authentication:** password hashes, JWTs, password-reset token hashes, email-verification code hashes, persistent auth-attempt keys/counters.
- **Commerce/finance:** orders, order lines, totals, payment method/reference number, payment records, inventory unit costs, suppliers, stock movements.
- **Operational records:** actor IDs, staff identities, audit-log fields.

Local `.env` files were observed by filename in the server and both client folders. Their contents were deliberately not read. Git tracked-file checks did not list those paths. This does not establish that no secrets exist in other files or in Git history.

## 5. External services and dependencies

- **PostgreSQL:** Prisma datasource uses `DATABASE_URL` and `DIRECT_URL`; project docs describe Neon. Actual target, network restrictions, TLS settings, backups, and database role grants are unverified.
- **Brevo:** `server/src/utils/email.js` sends transactional email through Brevo's HTTPS API for verification and password reset. Credentials are configured through environment variables; values were not inspected.
- **Frontend hosting:** Vercel rewrite files exist for both portals. No deployment secrets or live hosting configuration were accessed.
- **Payments:** The documented workflow uses cash-on-delivery and internal payment recording. No external payment gateway integration was found.
- **Other third-party runtime calls:** No other outgoing service integration was identified in the inspected server source.

## 6. Trust boundaries

1. **Untrusted browser/client → API:** Public catalog and auth endpoints accept Internet/client requests; staff and customer requests carry bearer JWTs. Browser storage is used for tokens in both portals.
2. **API → database:** Express services access shared PostgreSQL data through Prisma. The database is the authority for account, customer, order, inventory, and finance records.
3. **API → email provider:** The API sends email content and recipient addresses to Brevo over HTTPS. In local development without a Brevo key, auth codes/reset links are logged by the email utility; deployment mode and log access are unverified.
4. **Staff portal → shared business records:** Multiple staff roles access the same backend and database; role enforcement is implemented server-side in route middleware.
5. **Deployment boundary:** Client hosting, API hosting, database hosting, secret injection, TLS termination, proxy configuration, and network controls are not fully represented in this repository.

## 7. Items needing clarification

1. Is the intended target **local development/class demo only**, or should the review include a deployed environment? I will not contact or test a deployed system without explicit scope and authorization.
2. What are the actual API and database hosting environments, and are there deployment manifests or infrastructure files outside this repository?
3. Should Git history and repository hosting settings be in scope for secret exposure review? No secret values or history-wide scan have been inspected in Phase 1.
4. Are there known proxy/load-balancer settings that affect client IP handling for rate limiting or HTTPS termination?
5. Is the pending persistent-auth-attempt migration applied to the local database, or should Phase 3 treat database runtime behavior as unverified unless a fake local test database is configured?

## 8. Phase boundary

This document records the discovered system surface. It does not assert that any security control passes or fails. No application code was changed during this phase. Continue to Phase 2 only after approval and any applicable scope clarifications.
