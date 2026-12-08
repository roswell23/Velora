# 02 — Department & Module Overview

## 1. System Modules

| Module                        | Scope                                              | Primary Users     | Department / Role    |
| ----------------------------- | -------------------------------------------------- | ----------------- | -------------------- |
| Foundation                    | Authentication, Authorization, Layout, Admin Users | All users / Admin | `ADMIN`, System      |
| E-Commerce Catalog & Cart     | Storefront catalog, search, filter, cart           | Customers         | `CUSTOMER` (Public)  |
| E-Commerce Account & Checkout | Profile, auth, checkout, order tracking            | Customers         | `CUSTOMER`           |
| ERP Sales                     | Customer records, order view, walk-in orders        | Sales staff       | `SALES`, `ADMIN`     |
| ERP Product Catalog           | Product details, categories, pricing, storefront availability | All ERP staff     | `INVENTORY`, `ADMIN` manage |
| ERP Inventory & Warehouse     | Stock levels, reorder alerts, restock, movements, fulfillment | Inventory staff   | `INVENTORY`, `ADMIN` |
| ERP Finance                   | Payment recording, revenue tracking                | Finance staff     | `FINANCE`, `ADMIN`   |

_Full module specifications are maintained in `specs/<module>/spec.md`._

## 2. Code boundaries

Products and customers have separate backend modules and separate ERP frontend feature folders:

- Backend: `server/src/modules/products/` and `server/src/modules/customers/`
- ERP frontend: `client/admin/src/features/products/` and `client/admin/src/features/customers/`, with separate `/products` and `/customers` pages in the sidebar
- Storefront catalog: `client/customer/src/features/catalog/`

Orders connect the two records: each order belongs to one customer, and its order items reference products. They continue to use the same PostgreSQL database.
