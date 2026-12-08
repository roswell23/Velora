# VÉLORA Module-by-Module Demonstration Script

**Course:** System Integration and Architecture Group Project
**Tagline:** The Essence of Elegance.
**Presenters:** Members 1–5, following their assigned module ownership below.

This script introduces each approved project module in sequence, then demonstrates the two cross-department workflows. The quoted lines are presenter talk tracks; the bullets are actions to perform on screen.

## Demo setup

- Start the API at `http://localhost:5000`, customer storefront at `http://localhost:5173`, and ERP portal at `http://localhost:5174`.
- Use the seeded demo database. Demo users are `customer@velora.local`, `sales@velora.local`, `inventory@velora.local`, `finance@velora.local`, and `admin@velora.local`; use the `DEMO_SEED_PASSWORD` configured for the seed run.
- Keep one customer session and one ERP session available. For each ERP department handoff, sign out and sign in with that department’s account if the role menu needs to be shown.
- Product names, stock, totals, and generated order numbers depend on the current database. Read the values shown on screen instead of memorizing sample numbers.
- For Workflow 1, select an active product with at least one unit available. For Workflow 2, choose a product currently shown as low stock.

## Opening — System overview

**Presenter:** Any member
**Show:** Customer storefront and ERP portal, then the architecture/data-flow diagram in `docs/03-architecture.md` or `docs/04-screenshots-and-data-flow.md`.

> “VÉLORA is a perfume storefront and internal ERP portal backed by one API and one PostgreSQL database. Our modules share customers, products, orders, stock movements, and payments, so a change in one department is visible to the others.”

## Module 1 — `auth`: Authentication and access control

**Presenter:** Member 5 (shared foundation)
**Show:** Customer and staff sign-in pages; role-specific ERP sidebar.

- Sign in to the storefront as `customer@velora.local`, then sign in to the ERP as a staff user.
- Point out that the customer and staff sessions use separate sign-in flows.
- In the ERP, show that navigation changes with the signed-in staff role.

> “The auth module handles customer and staff sign-in and issues a signed token. On protected requests, authentication middleware validates the token and attaches the current user to the request. Separate role middleware checks whether that user can access each API route, so permissions do not depend on which menu links are visible.”

## Module 2 — `users`: Admin staff management

**Presenter:** Member 5 (shared foundation)
**Show:** Admin → Users.

- Sign in as `admin@velora.local`, open the staff user table, and demonstrate search and role/status visibility.
- Show the create or edit staff form. Avoid deactivating the account currently being used for the demo.

> “The users module is restricted to Admin. It manages staff accounts and their roles and active status; deactivated staff cannot sign in.”

## Module 3 — `customers`: Customer records for Sales

**Presenter:** Member 3 (ERP Sales)
**Show:** Sales → Customers.

- Sign in as `sales@velora.local`, search for a customer, and open the customer record.
- Click the customer’s name to open their full profile. Show their phone, email, address, online or walk-in status, order count, and registration date.

> “The customers module gives Sales a shared customer register. Online customer accounts and walk-in customer records can be associated with orders in the same system.”

## Module 4 — `categories`: Product category management

**Presenter:** Member 4 (ERP Inventory)
**Show:** The category dropdown in the ERP create/edit product form.

- Open the ERP product form and show the category options loaded from the shared categories endpoint.
- Point out the selected product category when viewing an existing product.

> “The categories module provides the classification used to organize products. The storefront and ERP read the same category and product records, keeping browsing and internal product management aligned.”

## Module 5 — `products`: Catalog and product records

**Presenter:** Member 1 (storefront) and Member 4 (ERP product management)
**Show:** Storefront collection/product detail, then ERP product list and product form if available.

- In the storefront, search, filter, sort, and open a product detail. Point out price and stock.
- In the ERP, show the corresponding product record and its management controls.
- Add an available product to the browser bag and show the quantity limit and subtotal.

> “The products module is the shared catalog source. Customers read active product information in the store, while authorized staff manage product data in the ERP. The bag is browser-stored; checkout rechecks stock and price on the server.”

## Module 6 — `orders`: ERP order register and walk-in order creation

**Presenter:** Member 3 (ERP Sales)
**Show:** Sales → Orders and the walk-in order form.

- Find the online order using its order number, source, or status. Open the details and show its customer, items, and total.
- Open the walk-in order form. Demonstrate choosing a customer and available products; close without submitting if avoiding an extra order.

> “The orders module gives staff a shared order register for online and internal sales. Sales can see customer checkout orders and create walk-in orders against current product records.”

## Module 7 — `my`: Customer profile and own orders

**Presenter:** Member 2 (E-Commerce B)
**Show:** Customer profile, checkout, order history, and order detail/tracker.

- As the demo customer, continue to checkout and show the saved profile contact and delivery details prefilled from the customer account.
- Continue from the bag to checkout, confirm delivery information and Cash on Delivery, and place the order.
- Read the generated order number, then show it in order history and open its tracker.

> “The `my` module provides customer-only profile and order actions. It limits each customer to their own information. Checkout recalculates price and validates stock in a transaction, then creates a pending, unpaid online order.”

## Module 8 — `inventory`: Stock, movements, and fulfillment

**Presenter:** Member 4 (ERP Inventory)
**Show:** Low-stock view, Stock In, movement history, and orders to fulfill.

- Sign in as `inventory@velora.local` and show a low-stock product with its current stock and reorder level.
- For Workflow 2, stock in a quantity with unit cost, confirm, and show the updated balance and movement record.
- Find the pending online order and fulfill it, choosing an order whose items are available.
- Show the fulfilled state and `SALE` stock movement.

> “The inventory module records stock-in and fulfillment activity alongside the balance. These changes are transactional and produce stock movement history. A fulfillment updates the same order the customer and Sales can see.”

## Module 9 — `payments`: Payment collection records

**Presenter:** Member 5 (ERP Finance)
**Show:** Finance → Orders Awaiting Payment and payment history.

- Sign in as `finance@velora.local` and locate the fulfilled unpaid order from this demo.
- Record the collected COD payment for the exact order total, choose the method, and optionally enter a reference.
- Show the saved payment record and the order’s paid state.

> “The payments module records a collection only for a fulfilled, unpaid order, and the amount must equal the order total. The payment record and paid status are saved together.”

## Module 10 — `finance`: Revenue and cost reporting

**Presenter:** Member 5 (ERP Finance)
**Show:** Finance dashboard and revenue/payment views.

- Show total revenue, unpaid receivables, and inventory purchase cost.
- After Module 9, refresh and point out how the recorded payment affects revenue and receivables.
- After a Workflow 2 restock, point out how stock-in unit costs contribute to purchase cost.

> “The finance module summarizes confirmed collections and procurement costs from shared payment and stock movement records. Revenue includes settled payments; restock cost is aggregated from stock-in activity.”

## End-to-end workflow 1 — Online order to payment

This is the live sequence connecting the storefront, customer account/order, Sales order, inventory, payment, and finance modules. If those steps were already performed during module introductions, revisit the resulting screens instead of creating another order.

1. **Customer / Member 2:** Place a COD order and note the generated order number and pending status.
2. **Sales / Member 3:** Find that order in the ERP order list and show its customer and items.
3. **Inventory / Member 4:** Fulfill it. Show the stock deduction and `SALE` movement.
4. **Customer / Member 2:** Refresh the order detail and show the fulfilled status.
5. **Finance / Member 5:** Record the COD payment and show the paid status and updated revenue.

> “This workflow shares one order across customer service, Sales, Inventory, and Finance. Each team sees the state written by the previous step, with stock and payment changes recorded against the same order.”

## End-to-end workflow 2 — Restock and cost visibility

1. **Inventory / Member 4:** Identify a low-stock product, record a stock-in with quantity and unit cost, and show the updated balance and movement.
2. **E-Commerce / Member 1:** Refresh the catalog/product detail and show the new available stock.
3. **Sales / Member 3:** Open the walk-in order form and show the same updated stock availability.
4. **Finance / Member 5:** Refresh the dashboard and show the updated inventory purchase cost.

> “A single restock updates the shared stock balance and records its purchase cost. The storefront, Sales, and Finance then read that shared data for their own work.”

## Closing

**Presenter:** Any member

> “VÉLORA brings the storefront and three ERP departments together through a shared API and database. We demonstrated customer ordering, Sales visibility, warehouse stock operations, and financial reconciliation as connected parts of one system.”
