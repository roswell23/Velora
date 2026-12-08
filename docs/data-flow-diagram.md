# VÉLORA Data Flow Diagram

This spec-driven DFD describes how data moves between the customer storefront, ERP portal, Express API, external email provider, and the shared PostgreSQL database. The process and store names below describe logical responsibilities; both portals use one modular-monolith API and one database.

## Spec basis

| Approved source | DFD scope | Requirement IDs |
| --- | --- | --- |
| [Foundation v1.3](../specs/foundation/spec.md) | Registration, email verification, authentication, reset, admin user management, audit, seed data | `AUTH-01`–`AUTH-09`, `ADM-01`–`ADM-04` |
| [E-Commerce Catalog v1.1](../specs/ecommerce-catalog/spec.md) | Public product/category browsing, stock availability, browser cart | `ECA-01`–`ECA-10` |
| [E-Commerce Account & Checkout v1.2](../specs/ecommerce-account-checkout/spec.md) | Profile, COD checkout, customer orders, tracking, own-order cancellation | `ECB-01`–`ECB-09` |
| [ERP Sales v1.0](../specs/erp-sales/spec.md) | Customer records, order search, walk-in orders and Sales cancellation | `SAL-01`–`SAL-09` |
| [ERP Inventory & Warehouse v1.3](../specs/erp-inventory/spec.md) | Product and stock management, stock movement history, fulfillment | `INV-01`–`INV-10` |
| [ERP Finance v1.0](../specs/erp-finance/spec.md) | COD collection, revenue, receivables, procurement cost, shared activity | `FIN-01`–`FIN-10` |
| [Account Pages requirements v0.2](../specs/account-pages/requirements.md) and [Storefront UI/UX v1.5](../specs/ecommerce-customer-uiux/spec.md) | Presentation changes that reuse existing account and catalog data flows | `ACC-01`–`ACC-18`, `ECA-11`–`ECA-23` |

Workflow 1 traces `ECB-03`–`ECB-08`, `SAL-04`–`SAL-05`, `INV-08`–`INV-09`, and `FIN-02`–`FIN-06`. Workflow 2 traces `INV-04`–`INV-07`, `ECA-07`, `SAL-07`, and `FIN-01`, `FIN-08`.

### Spec conflict to resolve

The approved Sales spec (`SAL-02`, §2, and `SAL-09`) grants `SALES` and `ADMIN` customer management and pending-order cancellation. For ERP order cancellation, the approved Inventory spec and project permission matrix grant permission to `ADMIN` only. The DFD identifies the Sales cancel request but marks its authorization as unresolved; the team should reconcile the specs, permission matrix, and endpoint documentation before treating that permission as final. Fulfillment remains `ADMIN` only under `INV-08`.

## Level 0 — System context

```mermaid
flowchart LR
    Customer[Customer]
    Staff[ERP staff<br/>ADMIN · SALES · INVENTORY · FINANCE]
    Email[Email delivery service<br/>(Brevo per Foundation spec)]
    System((VÉLORA<br/>Customer Storefront + ERP Portal + Backend API))

    Customer -->|Registration, sign-in, catalog/profile queries, checkout, order tracking and cancellation| System
    System -->|Catalog, account, order confirmation and tracking data| Customer
    Staff -->|Staff sign-in, customer/order queries, walk-in orders, inventory and finance actions| System
    System -->|Customer/order results, stock views, payment results and role-filtered reports| Staff
    System -->|Verification and password-reset email requests| Email
    Email -->|Delivery result| System
```

## Level 1 — Processes and data stores

```mermaid
flowchart LR
    Customer[Customer]
    Admin[ADMIN]
    Sales[SALES]
    Inventory[INVENTORY]
    Finance[FINANCE]
    Staff[All ERP staff]
    Email[Brevo email service]

    P1((1.0<br/>Identity and access))
    P2((2.0<br/>Catalog and customer records))
    P3((3.0<br/>Online and walk-in orders))
    P4((4.0<br/>Inventory and fulfillment))
    P5((5.0<br/>Payments and finance reporting))

    D1[(D1 Users and auth records)]
    D2[(D2 Customers)]
    D3[(D3 Categories and products)]
    D4[(D4 Orders and order items)]
    D5[(D5 Stock movements)]
    D6[(D6 Payments)]
    D7[(D7 Audit logs)]

    Customer -->|Registration, credentials, OTP and reset requests| P1
    Admin -->|Staff credentials and user administration| P1
    Sales -->|Staff credentials| P1
    Inventory -->|Staff credentials| P1
    Finance -->|Staff credentials| P1
    P1 -->|JWT/session result| Customer
    P1 -->|Staff JWT/session result| Staff
    P1 -->|Session and user-management result| Admin
    P1 <-->|User, verification-code and reset-token data| D1
    P1 -->|Create linked customer on registration| D2
    P1 -->|Verification/reset email request| Email
    Email -->|Email delivery result| P1
    P1 -->|Role change or deactivation audit entry| D7

    Customer -->|Product/category and profile queries| P2
    Sales -->|Customer search/create/update| P2
    Inventory -->|Customer lookup and product/category maintenance| P2
    Finance -->|Read-only customer lookup| P2
    Admin -->|Customer, product and category requests| P2
    P2 -->|Active catalog, price and stock availability| Customer
    P2 -->|Customer and catalog data| Sales
    P2 -->|Customer lookup and product data| Inventory
    P2 -->|Customer lookup| Finance
    P2 -->|Customer, product and category data| Admin
    P2 <-->|Customer records| D2
    P2 <-->|Category and product records| D3

    Customer -->|Cart item IDs, quantities, delivery details, checkout and own-order requests| P3
    Sales -->|Order search, walk-in order and pending-order cancel request*| P3
    Admin -->|Order search and pending-order cancel request| P3
    Inventory -->|Read-only pending-order query| P3
    Finance -->|Read-only order and payment-eligibility query| P3
    P3 -->|Confirmation, own order history and status| Customer
    P3 -->|Order list and walk-in order result| Sales
    P3 -->|Pending order details| Inventory
    P3 -->|Fulfilled/unpaid order details| Finance
    P3 -->|Order results| Admin
    P3 <-->|Order and line-item records| D4
    P3 <-->|Current product price and stock reads| D3

    Admin -->|Fulfill pending order request| P4
    Inventory -->|Stock-in, adjustment and movement-history requests| P4
    Admin -->|Stock and movement administration requests| P4
    P4 -->|Fulfillment result, stock, low-stock list and movement history| Admin
    P4 -->|Stock, low-stock list and movement history| Inventory
    P4 <-->|Product stock balance| D3
    P4 <-->|Order lines and fulfillment status update| D4
    P4 -->|Append STOCK_IN, ADJUSTMENT and SALE movement| D5
    D5 -->|Movement history| P4

    Finance -->|COD payment details and finance report queries| P5
    Admin -->|Payment and finance report queries| P5
    Staff -->|Shared activity count query (7/30/90 days)| P5
    P5 -->|Payment receipts and finance summaries with amounts| Finance
    P5 -->|Payment and finance results| Admin
    P5 -->|Order/payment activity counts without amounts| Staff
    P5 <-->|Order status, payment status and total| D4
    P5 <-->|Payment record| D6
    D5 -->|STOCK_IN quantity and unit cost| P5
```

`*` Sales cancellation authorization is disputed by approved sources; see [Spec conflict to resolve](#spec-conflict-to-resolve). The API enforces the final agreed role policy.

## Workflow 1 — Online order to payment

**Trace:** `ECB-03`–`ECB-08`, `SAL-04`–`SAL-05`, `INV-08`–`INV-09`, `FIN-02`–`FIN-06`.

1. The customer client keeps cart item IDs and quantities in `localStorage`. At checkout it sends item IDs, quantities, and delivery details to `POST /api/my/orders`; it does not authoritatively set prices or totals.
2. The API reads current `Product.unitPrice` and stock, validates all requested quantities, and transactionally creates an `ONLINE`, `PENDING`, `UNPAID` `Order` plus price-snapshotted `OrderItem` rows. It returns the order confirmation. A stock failure rejects the request without partial order data.
3. Sales staff query shared orders using `GET /api/orders`; customer identity/contact data is read from the same `Customer` store. The customer reads only their own order history/details through `/api/my/orders`. Either may request cancellation while the order is `PENDING`, subject to their respective rule and the Sales permission conflict above.
4. An `ADMIN` submits `POST /api/orders/:id/fulfill`. One transaction verifies stock for every line, deducts `Product.stock`, appends negative `SALE` movements, and sets the order to `FULFILLED`. If any line is short, the transaction rolls back. Inventory staff may inspect pending orders but cannot fulfill them.
5. Finance records COD collection through `POST /api/payments` only for a fulfilled, unpaid order. The transaction creates one `Payment` equal to the order total and changes `Order.paymentStatus` to `PAID`. Only confirmed payments count as revenue. The customer can then read the updated status through the customer portal.

## Workflow 2 — Restock and cost visibility

**Trace:** `INV-04`–`INV-07`, `ECA-07`, `SAL-07`, `FIN-01`, `FIN-08`.

1. Inventory requests `GET /api/inventory/low-stock`; the response includes active products where `stock <= reorderLevel`.
2. Inventory submits quantity, unit cost, supplier, and notes to `POST /api/inventory/stock-in`. The transaction increments `Product.stock` and appends a `STOCK_IN` movement with procurement data.
3. The storefront catalog and Sales walk-in order flow read the same product stock, so the change is visible in product availability and order creation.
4. Finance reads `STOCK_IN` movements and calculates purchase cost as the sum of quantity multiplied by unit cost. Inventory movement history is read-only; movements are append-only.

## Process and store mapping

| DFD element | Data and responsibility | Spec authority |
| --- | --- | --- |
| 1.0 Identity and access | `User`, email verification codes, reset tokens; customer/staff authentication and admin user changes | Foundation: `AUTH-01`–`AUTH-09`, `ADM-01`–`ADM-03` |
| 2.0 Catalog and customer records | `Customer`, `Category`, `Product`; public catalog, customer master records, product/category maintenance | Catalog: `ECA-01`–`ECA-10`; Sales: `SAL-02`–`SAL-03`; Inventory: `INV-02`–`INV-03` |
| 3.0 Online and walk-in orders | `Order`, `OrderItem`; checkout, order queries, walk-in creation, cancellation | Checkout: `ECB-03`–`ECB-09`; Sales: `SAL-04`–`SAL-09` |
| 4.0 Inventory and fulfillment | `Product.stock`, immutable `StockMovement`; stock-in, adjustment, low-stock, movement history and admin fulfillment | Inventory: `INV-01`–`INV-10` |
| 5.0 Payments and finance reporting | `Payment`, order payment state, finance aggregates and amount-free shared activity counts | Finance: `FIN-01`–`FIN-10` |
| D1 Users and auth records | `User`, `EmailVerificationCode`, `PasswordResetToken` | Foundation spec, §4 |
| D2 Customers | `Customer`, including linked online and walk-in customers | Foundation and Sales specs, §4 |
| D3 Categories and products | `Category`, `Product` including `unitPrice`, `stock`, and `reorderLevel` | Catalog and Inventory specs, §4 |
| D4 Orders and order items | `Order`, `OrderItem`, source/status/payment status and price snapshots | Checkout and Sales specs, §4 |
| D5 Stock movements | `StockMovement` with signed quantity, type, unit cost, reason, actor and optional order reference | Inventory and Finance specs, §4 |
| D6 Payments | `Payment` | Finance spec, §4 |
| D7 Audit logs | `AuditLog` for staff role changes/deactivation | Foundation spec, §4 |

## Boundaries and constraints

- Customer and ERP React clients call the shared Express API. Prisma is the persistence boundary to one centralized PostgreSQL database.
- The customer cart is client-side `localStorage`; the project has no persistent cart table. The backend recalculates order totals with database decimal prices.
- The API validates requests and enforces authentication, role access, and customer ownership. UI role-based hiding is not an authorization control.
- Checkout, fulfillment, stock-in/adjustment, and payment-state updates use database transactions. Every stock change creates an append-only movement, and stock cannot fall below zero.
- COD is the only checkout payment method. Payment collection records may use `CASH`, `BANK_TRANSFER`, or `OTHER`; no online payment gateway is in scope.
- Finance reports expose monetary totals only to `FINANCE` and `ADMIN`. The shared ERP activity flow returns counts, without payment amounts, to staff roles.
- `ADM-04` demo records are loaded by the seed script into the same database during setup; seeding is an operational data-loading path, not a customer/staff runtime request flow.
- The Account Pages and Storefront UI/UX specs change presentation and reuse existing APIs; they do not add database entities or alter these domain data flows.
