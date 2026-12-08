# VÉLORA Data Flow Diagram

This DFD describes the data flows required by the approved VÉLORA module specs. It follows the modular-monolith boundary: the customer storefront and ERP portal send requests to the Express API, which validates and authorizes them before Prisma reads or writes the shared PostgreSQL database.

## Spec basis

| Approved spec | DFD scope | Requirement IDs |
| --- | --- | --- |
| [Foundation](../specs/foundation/spec.md) v1.3 | Registration, authentication, verification, password reset, staff user administration | `AUTH-01`–`AUTH-09`, `ADM-01`–`ADM-03` |
| [E-Commerce Catalog](../specs/ecommerce-catalog/spec.md) | Product catalog, product availability, client-side cart | `ECA-01`–`ECA-10` |
| [E-Commerce Account & Checkout](../specs/ecommerce-account-checkout/spec.md) v1.2 | Customer profile, checkout, online orders, tracking and cancellation | `ECB-01`–`ECB-09` |
| [ERP Sales](../specs/erp-sales/spec.md) v1.0 | Customer records, order search, walk-in orders and cancellation | `SAL-01`–`SAL-09` |
| [ERP Inventory & Warehouse](../specs/erp-inventory/spec.md) v1.2 | Product and stock management, stock movements, fulfillment | `INV-01`–`INV-10` |
| [ERP Finance](../specs/erp-finance/spec.md) v1.0 | COD payment recording, revenue and procurement-cost reporting | `FIN-01`–`FIN-10` |

The workflows below trace [Workflow 1](../AGENTS.md#7-required-workflows) to `ECB-03`–`ECB-08`, `SAL-04`–`SAL-05`, `INV-08`–`INV-09`, and `FIN-02`–`FIN-04`. [Workflow 2](../AGENTS.md#7-required-workflows) traces to `INV-04`, `INV-06`–`INV-07`, `ECA-07`, `SAL-07`, and `FIN-01`, `FIN-08`.

**Spec conflict to reconcile:** ERP Sales requirement `SAL-09` allows `SALES` and `ADMIN` to cancel pending orders, while the project permission matrix and ERP Inventory spec restrict ERP order cancellation to `ADMIN`. This DFD follows the project permission matrix and ERP Inventory rule; update the Sales spec/API docs if the team confirms Admin-only cancellation.

## Level 0 — Context diagram

```mermaid
flowchart LR
    Customer[Customer]
    Staff[ERP staff<br/>ADMIN · SALES · INVENTORY · FINANCE]
    Email[Brevo email service]
    System((VÉLORA<br/>customer storefront + ERP API))

    Customer -->|Registration, sign-in, catalog/profile queries, checkout and order requests| System
    System -->|Verification/reset email request| Email
    Email -->|Email delivery result| System
    System -->|Catalog, account, order confirmation and tracking data| Customer
    Staff -->|Staff sign-in, customer/order queries, walk-in orders, inventory and finance actions| System
    System -->|Customer/order results, stock views, payment results and finance summaries| Staff
```

## Level 1 — Processes and data stores

```mermaid
flowchart LR
    Customer[Customer]
    Admin[ADMIN]
    Sales[SALES]
    Inventory[INVENTORY]
    Finance[FINANCE]
    Email[Brevo email service]

    P1((1.0<br/>Identity and access))
    P2((2.0<br/>Catalog and customer records))
    P3((3.0<br/>Order management))
    P4((4.0<br/>Inventory and fulfillment))
    P5((5.0<br/>Payments and finance))

    D1[(D1 Users and auth records)]
    D2[(D2 Customers)]
    D3[(D3 Categories and products)]
    D4[(D4 Orders and order items)]
    D5[(D5 Stock movements)]
    D6[(D6 Payments)]
    D7[(D7 Audit logs)]

    Customer -->|Registration, credentials, verification and reset requests| P1
    Admin -->|Staff credentials and user administration| P1
    Sales -->|Staff credentials| P1
    Inventory -->|Staff credentials| P1
    Finance -->|Staff credentials| P1
    P1 -->|Customer/staff session result| Customer
    P1 -->|Staff session and user-management result| Admin
    P1 <-->|User, verification-code and reset-token data| D1
    P1 -->|Linked customer record created at registration| D2
    P1 -->|Verification or password-reset email request| Email
    Email -->|Delivery result| P1
    P1 -->|Role-change/deactivation audit entry| D7

    Customer -->|Catalog queries and profile requests| P2
    Sales -->|Customer search and customer create/update| P2
    Inventory -->|Read-only customer lookup| P2
    Finance -->|Read-only customer lookup| P2
    Inventory -->|Product/category maintenance requests| P2
    Admin -->|Customer, product and category requests| P2
    P2 -->|Catalog and stock availability| Customer
    P2 -->|Customer and catalog results| Sales
    P2 -->|Customer lookup results| Inventory
    P2 -->|Customer lookup results| Finance
    P2 -->|Product/category results| Inventory
    P2 -->|Customer and catalog results| Admin
    P2 <-->|Customer records| D2
    P2 <-->|Product and category records| D3

    Customer -->|Cart item IDs, quantities, delivery details and checkout request| P3
    Customer -->|Own-order query/cancel request| P3
    Sales -->|Order query and walk-in order request| P3
    Inventory -->|Read-only pending-order query| P3
    Finance -->|Read-only order/payment eligibility query| P3
    Admin -->|Order query and pending-order cancel request| P3
    P3 -->|Order confirmation, history and status| Customer
    P3 -->|Order list and walk-in order result| Sales
    P3 -->|Pending order details| Inventory
    P3 -->|Fulfilled/unpaid order details| Finance
    P3 -->|Order list and cancel result| Admin
    P3 <-->|Order and line-item data| D4
    P3 <-->|Current price and stock reads| D3

    Admin -->|Fulfill/cancel pending order request| P4
    Inventory -->|Stock-in, adjustment and movement queries| P4
    P4 -->|Fulfillment result, low-stock list, updated stock and movement history| Admin
    P4 -->|Low-stock list, updated stock and movement history| Inventory
    P4 <-->|Product stock balance| D3
    P4 <-->|Order and line items for fulfillment; order status update| D4
    P4 -->|Append-only STOCK_IN, ADJUSTMENT and SALE movements| D5
    D5 -->|Movement data for inventory history| P4

    Finance -->|COD payment details and finance report queries| P5
    Admin -->|Payment and finance report queries| P5
    P5 -->|Payment receipt and finance summaries| Finance
    P5 -->|Payment and finance results| Admin
    P5 <-->|Order status, payment status and total| D4
    P5 <-->|Payment record| D6
    D5 -->|STOCK_IN quantity and unit cost| P5
```

## Workflow 1 — Online order to payment

Requirement trace: `ECB-03`–`ECB-08`, `SAL-04`–`SAL-05`, `INV-08`–`INV-09`, `FIN-02`–`FIN-04`.

1. The customer storefront sends product IDs, quantities, and delivery details to `POST /api/my/orders`. The API reads current product prices and stock, then transactionally creates an `ONLINE` order with `PENDING`/`UNPAID` status and its `OrderItem` snapshots. The cart stays in customer-side `localStorage`.
2. Sales staff read online and internal orders through `GET /api/orders`. The customer can read their own order and status through `/api/my/orders`.
3. An `ADMIN` initiates fulfillment from the Sales orders view. The fulfillment transaction checks every line against current stock, deducts stock, appends `SALE` movements, and marks the order `FULFILLED`. If any line lacks stock, the transaction rolls back and leaves stock unchanged. Inventory staff can inspect pending orders but do not fulfill them. The customer sees the updated status in order tracking.
4. Finance records COD collection for a fulfilled, unpaid order through `POST /api/payments`. A transaction creates the `Payment` record and changes `Order.paymentStatus` to `PAID`. Finance revenue uses paid payments/orders; an order is not counted as revenue while unpaid.

## Workflow 2 — Restock and cost visibility

Requirement trace: `INV-04`, `INV-06`–`INV-07`, `ECA-07`, `SAL-07`, `FIN-01`, `FIN-08`.

1. Inventory staff request the low-stock list from `GET /api/inventory/low-stock`; it includes active products where `stock <= reorderLevel`.
2. Inventory staff submit quantity and unit cost to `POST /api/inventory/stock-in`. The transaction increases `Product.stock` and appends a `STOCK_IN` movement with the quantity and unit cost.
3. Customer catalog and Sales order creation read the shared product stock, so the updated availability appears in the storefront and walk-in order flow.
4. Finance reads stock movement data and calculates procurement cost from `STOCK_IN` quantity multiplied by unit cost for the finance dashboard.

## Process, store, and authority mapping

| DFD element | Data and responsibility | Spec authority |
| --- | --- | --- |
| 1.0 Identity and access | `User`, email verification codes, password-reset tokens; registration, sign-in, sessions and admin user changes | Foundation: `AUTH-01`–`AUTH-09`, `ADM-01`–`ADM-03` |
| 2.0 Catalog and customer records | `Customer`, `Category`, `Product`; catalog reads, customer records, product/category maintenance | Catalog: `ECA-01`–`ECA-10`; Sales: `SAL-02`–`SAL-03`; Inventory: `INV-02`–`INV-03` |
| 3.0 Order management | `Order`, `OrderItem`; online checkout, order reads, walk-in order creation, customer and admin cancellation | Checkout: `ECB-03`–`ECB-09`; Sales: `SAL-04`–`SAL-08` (`SAL-09` conflict noted above) |
| 4.0 Inventory and fulfillment | `Product.stock`, immutable `StockMovement`; stock-in, adjustment, low-stock, movement history and admin fulfillment | Inventory: `INV-01`–`INV-10` |
| 5.0 Payments and finance | `Payment`, order payment state and finance aggregates | Finance: `FIN-01`–`FIN-10` |
| D1 Users and auth records | `User`, `EmailVerificationCode`, `PasswordResetToken` | Foundation spec, §4 |
| D2 Customers | `Customer` | Sales spec, §4; Foundation spec, §4 |
| D3 Categories and products | `Category`, `Product` including `unitPrice`, `stock`, `reorderLevel` | Catalog and Inventory specs, §4 |
| D4 Orders and order items | `Order`, `OrderItem` including source, status, payment status and price snapshots | Checkout and Sales specs, §4 |
| D5 Stock movements | `StockMovement` with signed quantity, type, unit cost and optional order reference | Inventory and Finance specs, §4 |
| D6 Payments | `Payment` | Finance spec, §4 |
| D7 Audit logs | `AuditLog` entries for staff role changes/deactivation | Foundation spec, §4 |

## Boundaries and constraints

- The React customer storefront and ERP portal are separate clients of the shared Express API. Persistent data flows through Prisma to the single PostgreSQL database.
- Customer cart contents remain in client `localStorage` until checkout; there is no persistent cart data store.
- Product prices and order totals use database decimal values. The backend recalculates checkout totals from current product prices.
- Every stock alteration writes an append-only `StockMovement`; stock must remain non-negative. Checkout, fulfillment, stock-in/adjustment, and payment state changes use database transactions as specified.
- Payment is COD only. No online payment gateway is part of these flows.
- Authorization is enforced by the API. In particular, only `ADMIN` can fulfill or cancel ERP orders; `SALES` and `INVENTORY` can read order status, while `CUSTOMER` can access only their own orders.
