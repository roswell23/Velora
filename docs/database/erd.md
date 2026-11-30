# VÉLORA Database ERD and Schema Reference

This document describes the PostgreSQL data model represented by [`server/prisma/schema.prisma`](../../server/prisma/schema.prisma). The application uses one centralized database for customer e-commerce, ERP sales, inventory, finance, and administration.

> Keep this document aligned with the Prisma schema. Prisma model names use PascalCase; the physical PostgreSQL table names are the plural snake_case names specified with `@@map`.

## Login and customer registration flows (before system use)

Login and account creation are application flows, not database entities. Customer and staff logins both authenticate against `User`; registered customers also have a linked `Customer` profile. Customer email verification codes are stored before the account is created, so they have no `User` foreign key. Staff accounts are created by an administrator and do not use the customer registration flow.

```mermaid
flowchart TD
    A[Choose customer storefront or ERP portal] --> B{Customer or staff?}
    B -- Customer: existing account --> C[Customer login]
    C --> D[Find User by email; verify passwordHash, CUSTOMER role, and active status]
    D --> E{Valid?}
    E -- Yes --> F[Customer is signed in]
    E -- No --> C
    B -- Customer: new account --> G[Submit name, email, password, phone, address]
    G --> H[Request verification code]
    H --> I[Store code hash in EmailVerificationCode]
    I --> J[Submit verification code]
    J --> K{Code valid, unused, and unexpired?}
    K -- No --> J
    K -- Yes --> L[Create User with CUSTOMER role]
    L --> M[Create linked Customer profile]
    M --> F
    B -- Staff --> S[Staff login]
    S --> T[Find User by email; verify passwordHash, non-CUSTOMER role, and active status]
    T --> U{Valid?}
    U -- Yes --> V[Staff is signed in]
    U -- No --> S
    W[Administrator creates staff User] --> S
    F --> N[Browse catalog and add items to cart]
    N --> O[Checkout creates Order and OrderItem records]
```

The cart stays in the customer frontend; it is not persisted as a database table. Login does not create a separate login record in this schema. The backend authenticates against `User.email` and `User.passwordHash`, then checks role and active status; session/token handling is outside this ERD.

## Entity relationship diagram

```mermaid
erDiagram
    User o|--o| Customer : "account for"
    User o|--o{ Order : "creates"
    User o|--o{ Order : "fulfills"
    User ||--o{ Payment : "records"
    User ||--o{ StockMovement : "performs"
    User ||--o{ PasswordResetToken : "owns"
    User o|--o{ AuditLog : "acts in"
    Category ||--o{ Product : "classifies"
    Customer ||--o{ Order : "places"
    Order ||--o{ OrderItem : "contains"
    Order ||--o| Payment : "has receipt"
    Order o|--o{ StockMovement : "referenced by"
    Product ||--o{ OrderItem : "ordered as"
    Product ||--o{ StockMovement : "has movements"

    User {
        int id PK
        string name
        string email UK
        string passwordHash
        Role role
        boolean isActive
        datetime createdAt
        datetime updatedAt
    }
    Customer {
        int id PK
        int userId FK "nullable, unique"
        string name
        string phone
        string email "nullable"
        string address "nullable"
        datetime createdAt
        datetime updatedAt
    }
    Category {
        int id PK
        string name UK
        string description "nullable"
        datetime createdAt
    }
    Product {
        int id PK
        int categoryId FK
        string sku UK
        string name
        string brand
        string description
        string imageUrl "nullable"
        string imageAlt
        string size
        decimal unitPrice
        int stock
        int reorderLevel
        boolean isActive
        datetime createdAt
        datetime updatedAt
    }
    Order {
        int id PK
        string orderNumber UK
        int customerId FK
        OrderSource source
        int createdById FK "nullable"
        OrderStatus status
        PaymentStatus paymentStatus
        PaymentMethod paymentMethod
        string deliveryAddress
        decimal total
        datetime createdAt
        datetime fulfilledAt "nullable"
        int fulfilledById FK "nullable"
    }
    OrderItem {
        int id PK
        int orderId FK
        int productId FK
        string productName
        decimal unitPrice
        int quantity
        decimal lineTotal
    }
    Payment {
        int id PK
        int orderId FK "unique"
        decimal amount
        PaymentRecordMethod method
        string referenceNo "nullable"
        int recordedById FK
        datetime paidAt
    }
    StockMovement {
        int id PK
        int productId FK
        StockMovementType type
        int quantity
        decimal unitCost "nullable"
        string reason "nullable"
        int referenceOrderId FK "nullable"
        int performedById FK
        datetime createdAt
    }
    PasswordResetToken {
        int id PK
        int userId FK
        string tokenHash UK
        datetime expiresAt
        datetime usedAt "nullable"
        datetime createdAt
    }
    EmailVerificationCode {
        int id PK
        string email
        string codeHash
        datetime expiresAt
        datetime usedAt "nullable"
        datetime createdAt
    }
    AuditLog {
        int id PK
        int actorId FK "nullable"
        string action
        string entityType
        string entityId
        string details "nullable"
        datetime createdAt
    }
```

`EmailVerificationCode` is intentionally standalone: a code can be issued before the user account exists. `Order.createdById` is null for online orders. `Customer.userId` is null for walk-in customers. The `Order` to `Payment` relationship is optional on both sides in storage: an order may have no payment row, and `Payment.orderId` is unique so a payment row can belong to at most one order.

## Enums

| Enum | Values |
| --- | --- |
| `Role` | `CUSTOMER`, `ADMIN`, `SALES`, `INVENTORY`, `FINANCE` |
| `OrderSource` | `ONLINE`, `INTERNAL` |
| `OrderStatus` | `PENDING`, `FULFILLED`, `CANCELLED` |
| `PaymentStatus` | `UNPAID`, `PAID` |
| `PaymentMethod` | `COD` |
| `PaymentRecordMethod` | `CASH`, `BANK_TRANSFER`, `OTHER` |
| `StockMovementType` | `STOCK_IN`, `SALE`, `ADJUSTMENT` |

## Tables and fields

Types below use Prisma names with the database native type in parentheses where specified. `?` means nullable. `PK` is primary key, `FK` is foreign key, and `UK` is unique. Prisma `Int` IDs use autoincrement defaults. Prisma `DateTime` fields map to PostgreSQL timestamps; `Decimal` currency fields use `DECIMAL(10,2)`.

### `User` (`users`)

Staff and registered customer login accounts.

| Field | Type | Constraints / default |
| --- | --- | --- |
| `id` | `Int` | PK, autoincrement |
| `name` | `String` (`VARCHAR(100)`) | Required |
| `email` | `String` (`VARCHAR(255)`) | Required, UK |
| `passwordHash` | `String` (`VARCHAR(255)`) | Required |
| `role` | `Role` enum | Required; indexed |
| `isActive` | `Boolean` | Required, default `true` |
| `createdAt` | `DateTime` | Required, default `now()` |
| `updatedAt` | `DateTime` | Required, Prisma `@updatedAt` |

Relations: optional one-to-one `Customer`; many `Order` rows through `createdBy` and `fulfilledBy`; many `Payment`, `StockMovement`, `PasswordResetToken`, and `AuditLog` rows.

### `Customer` (`customers`)

Customer contact and delivery profile. Walk-in customers do not need a linked `User` account.

| Field | Type | Constraints / default |
| --- | --- | --- |
| `id` | `Int` | PK, autoincrement |
| `userId` | `Int?` | Optional, UK, FK → `User.id` |
| `name` | `String` (`VARCHAR(100)`) | Required; indexed |
| `phone` | `String` (`VARCHAR(30)`) | Required; indexed |
| `email` | `String?` (`VARCHAR(255)`) | Optional; indexed |
| `address` | `String?` (`TEXT`) | Optional |
| `createdAt` | `DateTime` | Required, default `now()` |
| `updatedAt` | `DateTime` | Required, Prisma `@updatedAt` |

Relations: optional linked `User`; many `Order` rows.

### `Category` (`categories`)

Fragrance classification for products.

| Field | Type | Constraints / default |
| --- | --- | --- |
| `id` | `Int` | PK, autoincrement |
| `name` | `String` (`VARCHAR(100)`) | Required, UK |
| `description` | `String?` (`TEXT`) | Optional |
| `createdAt` | `DateTime` | Required, default `now()` |

Relations: many `Product` rows.

### `Product` (`products`)

Perfume catalog item with current selling price and stock balance.

| Field | Type | Constraints / default |
| --- | --- | --- |
| `id` | `Int` | PK, autoincrement |
| `categoryId` | `Int` | Required, FK → `Category.id`; indexed |
| `sku` | `String` (`VARCHAR(50)`) | Required, UK |
| `name` | `String` (`VARCHAR(150)`) | Required; indexed |
| `brand` | `String` (`VARCHAR(100)`) | Required |
| `description` | `String` (`TEXT`) | Required |
| `imageUrl` | `String?` (`VARCHAR(500)`) | Optional |
| `imageAlt` | `String` (`VARCHAR(255)`) | Required, default `""` |
| `size` | `String` (`VARCHAR(30)`) | Required |
| `unitPrice` | `Decimal` (`DECIMAL(10,2)`) | Required |
| `stock` | `Int` | Required, default `0` |
| `reorderLevel` | `Int` | Required, default `5` |
| `isActive` | `Boolean` | Required, default `true`; indexed |
| `createdAt` | `DateTime` | Required, default `now()` |
| `updatedAt` | `DateTime` | Required, Prisma `@updatedAt` |

Relations: belongs to one `Category`; many `OrderItem` and `StockMovement` rows.

### `Order` (`orders`)

Online or internal customer order. `total` is stored as a decimal snapshot of the order value.

| Field | Type | Constraints / default |
| --- | --- | --- |
| `id` | `Int` | PK, autoincrement |
| `orderNumber` | `String` (`VARCHAR(50)`) | Required, UK |
| `customerId` | `Int` | Required, FK → `Customer.id`; indexed |
| `source` | `OrderSource` enum | Required; indexed |
| `createdById` | `Int?` | Optional, FK → `User.id` |
| `status` | `OrderStatus` enum | Required, default `PENDING`; indexed |
| `paymentStatus` | `PaymentStatus` enum | Required, default `UNPAID`; indexed |
| `paymentMethod` | `PaymentMethod` enum | Required, default `COD` |
| `deliveryAddress` | `String` (`TEXT`) | Required |
| `total` | `Decimal` (`DECIMAL(10,2)`) | Required |
| `createdAt` | `DateTime` | Required, default `now()`; indexed |
| `fulfilledAt` | `DateTime?` | Optional |
| `fulfilledById` | `Int?` | Optional, FK → `User.id` |

Relations: belongs to one `Customer`; optionally created and fulfilled by `User`; has many `OrderItem`, optional one-to-one `Payment`, and many `StockMovement` rows.

### `OrderItem` (`order_items`)

Order line storing product name and price snapshots so later catalog edits do not rewrite the purchased details.

| Field | Type | Constraints / default |
| --- | --- | --- |
| `id` | `Int` | PK, autoincrement |
| `orderId` | `Int` | Required, FK → `Order.id` with cascade delete; indexed |
| `productId` | `Int` | Required, FK → `Product.id`; indexed |
| `productName` | `String` (`VARCHAR(150)`) | Required |
| `unitPrice` | `Decimal` (`DECIMAL(10,2)`) | Required |
| `quantity` | `Int` | Required |
| `lineTotal` | `Decimal` (`DECIMAL(10,2)`) | Required |

Relations: belongs to one `Order` and one `Product`.

### `Payment` (`payments`)

Receipt for recording collected COD funds. A unique `orderId` limits the schema to at most one payment row per order.

| Field | Type | Constraints / default |
| --- | --- | --- |
| `id` | `Int` | PK, autoincrement |
| `orderId` | `Int` | Required, UK, FK → `Order.id` |
| `amount` | `Decimal` (`DECIMAL(10,2)`) | Required |
| `method` | `PaymentRecordMethod` enum | Required, default `CASH` |
| `referenceNo` | `String?` (`VARCHAR(100)`) | Optional |
| `recordedById` | `Int` | Required, FK → `User.id` |
| `paidAt` | `DateTime` | Required, default `now()`; indexed |

Relations: belongs to one `Order` and one recording `User`.

### `StockMovement` (`stock_movements`)

Inventory change history. `quantity` is signed: positive for increases and negative for decreases.

| Field | Type | Constraints / default |
| --- | --- | --- |
| `id` | `Int` | PK, autoincrement |
| `productId` | `Int` | Required, FK → `Product.id`; indexed |
| `type` | `StockMovementType` enum | Required; indexed |
| `quantity` | `Int` | Required |
| `unitCost` | `Decimal?` (`DECIMAL(10,2)`) | Optional |
| `reason` | `String?` (`TEXT`) | Optional |
| `referenceOrderId` | `Int?` | Optional, FK → `Order.id` |
| `performedById` | `Int` | Required, FK → `User.id` |
| `createdAt` | `DateTime` | Required, default `now()`; indexed |

Relations: belongs to one `Product` and one performing `User`; may reference one `Order`.

### `PasswordResetToken` (`password_reset_tokens`)

Stores hashed single-use password reset tokens.

| Field | Type | Constraints / default |
| --- | --- | --- |
| `id` | `Int` | PK, autoincrement |
| `userId` | `Int` | Required, FK → `User.id`; indexed |
| `tokenHash` | `String` (`VARCHAR(64)`) | Required, UK |
| `expiresAt` | `DateTime` | Required; indexed |
| `usedAt` | `DateTime?` | Optional |
| `createdAt` | `DateTime` | Required, default `now()` |

Relations: belongs to one `User`.

### `EmailVerificationCode` (`email_verification_codes`)

Stores hashed email verification codes before account creation. It intentionally has no `User` foreign key.

| Field | Type | Constraints / default |
| --- | --- | --- |
| `id` | `Int` | PK, autoincrement |
| `email` | `String` (`VARCHAR(255)`) | Required; indexed |
| `codeHash` | `String` (`VARCHAR(64)`) | Required |
| `expiresAt` | `DateTime` | Required; indexed |
| `usedAt` | `DateTime?` | Optional |
| `createdAt` | `DateTime` | Required, default `now()` |

### `AuditLog` (`audit_logs`)

Administrative event record with a polymorphic entity reference represented by `entityType` and `entityId` strings.

| Field | Type | Constraints / default |
| --- | --- | --- |
| `id` | `Int` | PK, autoincrement |
| `actorId` | `Int?` | Optional, FK → `User.id` |
| `action` | `String` (`VARCHAR(100)`) | Required; indexed |
| `entityType` | `String` (`VARCHAR(50)`) | Required; indexed |
| `entityId` | `String` (`VARCHAR(50)`) | Required |
| `details` | `String?` (`TEXT`) | Optional |
| `createdAt` | `DateTime` | Required, default `now()`; indexed |

Relations: optionally belongs to an actor `User`.

## Indexes and constraints in Prisma schema

- Primary keys are the `id` field of each model.
- Unique fields: `User.email`, `Customer.userId`, `Category.name`, `Product.sku`, `Order.orderNumber`, `Payment.orderId`, and `PasswordResetToken.tokenHash`.
- Additional indexes: `User.role`; `Customer.name`, `Customer.phone`, `Customer.email`; `Product.categoryId`, `Product.isActive`, `Product.name`; `Order.status`, `Order.source`, `Order.paymentStatus`, `Order.customerId`, `Order.createdAt`; `OrderItem.orderId`, `OrderItem.productId`; `Payment.paidAt`; `StockMovement.productId`, `StockMovement.type`, `StockMovement.createdAt`; `PasswordResetToken.userId`, `PasswordResetToken.expiresAt`; `EmailVerificationCode.email`, `EmailVerificationCode.expiresAt`; and `AuditLog.action`, `AuditLog.entityType`, `AuditLog.createdAt`.
- Foreign keys follow the relations in the diagram. `OrderItem.orderId` has `onDelete: Cascade`; other relations use Prisma's default referential actions.
- Prisma schema defines no explicit `CHECK` constraints for nonnegative stock, positive item quantity, amount matching, or movement immutability. Enforce these in application logic and/or add database migrations if they must be guaranteed by PostgreSQL.

## Cross-module data flows

1. **Customer access:** customer logs in using `User`, or verifies an email using `EmailVerificationCode` and then creates a `User` plus linked `Customer` profile.
2. **Online checkout:** signed-in customer checks out; the backend creates an `Order` and `OrderItem` snapshots with source `ONLINE` and initial statuses `PENDING` / `UNPAID`.
3. **Sales and fulfillment:** ERP reads the same `Order` and `OrderItem` records. Fulfillment updates `Order` and creates `StockMovement` rows while changing `Product.stock`.
4. **Finance:** collection creates one `Payment` row per order and updates `Order.paymentStatus`.
5. **Restocking:** inventory changes `Product.stock` and logs `StockMovement` with type `STOCK_IN`; `unitCost` records purchase cost when supplied.

These workflows require transactions in the backend when changing multiple related records. The Prisma schema describes the data model; transaction behavior and authorization are implemented in application code.
