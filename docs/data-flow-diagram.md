# VÉLORA Data Flow Diagram

This DFD shows how customers and ERP departments exchange data through the shared backend and PostgreSQL database. It follows the documented workflows: online COD orders, fulfillment and payment, walk-in sales, inventory restocking, and finance reporting.

## Level 0 — Context diagram

```mermaid
flowchart LR
    Customer[Customer]
    Staff[ERP Staff<br/>Admin · Sales · Inventory · Finance]
    Email[Email Provider<br/>Verification and password reset]
    System((VÉLORA System))

    Customer -->|Registration, login, catalog queries,<br/>checkout, profile and order requests| System
    System -->|Catalog, account results,<br/>order confirmation and status| Customer
    Staff -->|Sign-in, customer and order actions,<br/>stock changes, payment records| System
    System -->|Dashboards, customer/order data,<br/>inventory and finance summaries| Staff
    System -->|Verification and reset email requests| Email
    Email -->|Delivery result| System
```

## Level 1 — Processes and data stores

```mermaid
flowchart LR
    Customer[Customer]
    Staff[ERP Staff<br/>Admin · Sales · Inventory · Finance]
    Email[Email Provider]

    P1((1.0<br/>Identity and access))
    P2((2.0<br/>Catalog and customer data))
    P3((3.0<br/>Order management))
    P4((4.0<br/>Inventory management))
    P5((5.0<br/>Payments and finance))

    D1[(D1 Users and customers)]
    D2[(D2 Products and categories)]
    D3[(D3 Orders and order items)]
    D4[(D4 Stock movements)]
    D5[(D5 Payments)]

    Customer -->|Registration, credentials, profile requests| P1
    Staff -->|Staff credentials and admin user actions| P1
    P1 -->|Account/session result| Customer
    P1 -->|Session result and user administration result| Staff
    P1 <-->|Account data| D1
    P1 -->|Verification/reset email request| Email
    Email -->|Delivery status| P1

    Customer -->|Catalog search and product queries| P2
    Staff -->|Customer search and product/category maintenance| P2
    P2 -->|Product catalog and stock availability| Customer
    P2 -->|Customer and catalog results| Staff
    P2 <-->|Customer records| D1
    P2 <-->|Product and category records| D2

    Customer -->|Cart contents, delivery details, checkout request| P3
    Staff -->|Order search, walk-in order, fulfillment request| P3
    P3 -->|Order confirmation and tracking status| Customer
    P3 -->|Order lists and fulfillment result| Staff
    P3 <-->|Order and line-item records| D3
    P3 -->|Stock deduction request| P4
    P4 -->|Available stock validation/result| P3

    Staff -->|Stock-in and adjustment details| P4
    P4 -->|Low-stock list and updated stock result| Staff
    P4 <-->|Product stock balance| D2
    P4 -->|Movement record| D4
    P4 -->|Updated stock view| P2

    Staff -->|COD payment details and finance queries| P5
    P5 -->|Payment receipt and revenue/purchase summaries| Staff
    P5 <-->|Order/payment status and totals| D3
    P5 <-->|Payment records| D5
    P5 <-->|Stock-in cost history| D4
```

## Workflow data movement

1. **Online order to payment:** Customer checkout sends item IDs, quantities, and delivery details to order management. The backend reads current prices and stock, writes an `Order` and `OrderItem` rows, and returns confirmation. ERP sales reads the shared order; fulfillment deducts stock and adds a `SALE` movement; finance records the COD collection and marks the order paid. The customer tracker reads the resulting status.
2. **Restock and cost visibility:** Inventory records quantity and unit cost. The backend updates `Product.stock` and writes a `STOCK_IN` movement. Catalog and sales read the changed stock; finance aggregates purchase cost from stock movement records.
3. **Walk-in sale:** Sales looks up or creates a customer, submits order lines, and receives an order result. The order is stored as `INTERNAL`; fulfillment and payment follow the same shared inventory and finance processes.

## Process and store mapping

| DFD element | Main data handled |
| --- | --- |
| 1.0 Identity and access | `User`, `Customer`, verification codes, password reset tokens, role/session results |
| 2.0 Catalog and customer data | `Category`, `Product`, customer profile and search data |
| 3.0 Order management | `Order`, `OrderItem`, checkout totals, order status and fulfillment requests |
| 4.0 Inventory management | Product stock balance and `StockMovement` records (`STOCK_IN`, `SALE`, `ADJUSTMENT`) |
| 5.0 Payments and finance | `Payment`, paid order totals, revenue and procurement cost summaries |

All persistent reads and writes pass through the Express API and Prisma to the centralized PostgreSQL database. The shopping cart remains in the customer frontend until checkout; it is not a database data store.
