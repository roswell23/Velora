# Account Pages Requirements

Owner: Vélora team  
Status: Approved  
Version: 0.2

## 1. Purpose

Redesign the signed-in customer Profile and Your Orders pages to match the supplied VÉLORA visual references while using the existing customer APIs and database fields. This feature is frontend-only; it does not add API endpoints, database fields, or order statuses.

## 2. Roles and permissions

| Role | Orders | Profile |
| --- | --- | --- |
| CUSTOMER | View only their own online orders and details | View and update only their own profile |
| Staff roles | No access through customer account pages | No access through customer account pages |

The backend remains authoritative for authentication, role checks, and customer ownership.

## 3. Requirements

| ID | Requirement | Priority |
| --- | --- | --- |
| ACC-01 | Both pages shall share account navigation for VÉLORA, Boutique, Orders, and Profile, with the current page marked accessibly. | Must |
| ACC-02 | Both pages shall use Playfair Display headings, Inter body text, background #F7F6F2, white cards, text #262522, muted text #5F5A50, gold #8C7750, small gold text #766138, thin borders #E5E1D8, square cards, and a 1040px maximum content width. | Must |
| ACC-03 | Signed-out visitors shall be redirected to sign-in with the requested account page as the return destination. | Must |
| ACC-04 | Account pages shall present distinct loading, error, empty, saving, and saved states as applicable. | Must |
| ACC-05 | At 320px and wider, pages shall remain usable without page-level horizontal scrolling. | Must |
| ACC-06 | Controls shall use semantic elements, associated labels, visible keyboard focus, and accessible status/error announcements. | Must |
| ACC-07 | Orders shall show only the signed-in customer's online orders, newest first. | Must |
| ACC-08 | Order cards shall show available order number, date, actual status, item-line count, and server-provided total. Item names, quantities, prices, and delivery address shall appear on the existing order detail page. Missing image/color/size data shall not be fabricated. | Must |
| ACC-09 | Order status shall use the persisted lifecycle (`PENDING`, `FULFILLED`, `CANCELLED`) and payment status available from the existing API. No Confirmed, Shipped, or Delivered states shall be implied. | Must |
| ACC-10 | Each order card shall provide a Track order action to its order detail page; the detail page shall retain a clear route to item, delivery, and payment details. | Must |
| ACC-11 | An empty order list shall explain that there are no orders and provide a working Boutique link. | Must |
| ACC-12 | Order date display shall use UTC so its calendar date agrees with the UTC date prefix generated in the order number. | Must |
| ACC-13 | Profile shall include an identity panel with the customer's initial, name, email, Orders link, and delivery-address section link. | Must |
| ACC-14 | Profile shall show editable full name and phone, and a labelled read-only email. | Must |
| ACC-15 | Delivery address shall remain one editable, multiline free-form field, matching the existing profile model and API. | Must |
| ACC-16 | Saving shall send only the signed-in customer's editable name, phone, and free-form address; the server response shall update displayed values and a success message. | Must |
| ACC-17 | Phone validation shall retain the existing API rule (trimmed length 7–30 characters); the UI shall identify a violation and prevent the request. No locale-specific phone format or normalization shall be introduced. | Must |
| ACC-18 | Profile load/save failures shall show a recovery action and preserve entered values where possible. | Must |

## 4. Data used

| Data | Read | Written | Source |
| --- | --- | --- | --- |
| Customer profile | name, email, phone, address | name, phone, address | GET/PUT `/api/my/profile` |
| Customer orders | orderNumber, status, paymentStatus, total, createdAt, itemCount | None | GET `/api/my/orders` |
| Order details | orderNumber, status, paymentStatus, total, createdAt, deliveryAddress, item name, quantity, unitPrice, lineTotal | None | GET `/api/my/orders/:id` |

The order list API does not return order item lines. The order detail API does not provide historical image, color, or size snapshots. The UI shall omit unavailable data.

## 5. API endpoints

Reuse existing owner-scoped endpoints; no API changes are in scope.

| Method | Path | Role | Purpose |
| --- | --- | --- | --- |
| GET | `/api/my/profile` | CUSTOMER | Read the signed-in customer's profile |
| PUT | `/api/my/profile` | CUSTOMER | Update name, phone, and free-form address |
| GET | `/api/my/orders` | CUSTOMER | List the signed-in customer's orders, newest first |
| GET | `/api/my/orders/:id` | CUSTOMER | Read one owned order and its details |

## 6. UI pages and behavior

- `/profile`: shared account navigation; “Your profile.” heading; identity panel; personal information form; one free-form delivery-address textarea; save feedback.
- `/orders`: shared account navigation; “Your orders.” heading; newest-first order cards with actual status, order number/date, item-line count, total, and Track order action.
- `/orders/:id`: retain the current order detail/tracking route and align its labels with actual order and payment states.
- Both account pages shall match the supplied visual references while adapting to narrow screens.

## 7. Business rules and validations

1. Customer identity is taken from the authenticated session; the client shall not submit a customer ID.
2. Backend CUSTOMER-role and ownership checks remain unchanged.
3. Email is read-only and excluded from profile updates.
4. Phone follows the existing 7–30 trimmed-character rule; no new locale-specific rule is introduced.
5. Address remains the existing optional free-form string (maximum 500 characters).
6. Order lifecycle remains `PENDING`, `FULFILLED`, and `CANCELLED`; payment state remains as returned by the API.
7. Totals come from the server and use the existing money formatter.
8. Order dates are formatted in UTC to agree with the UTC date used in order-number generation.

## 8. Acceptance criteria

| ID | Acceptance criteria |
| --- | --- |
| ACC-01 | Both account routes show shared navigation and expose the active route with `aria-current="page"`. |
| ACC-02 | Account pages follow the specified typography, colors, card treatment, and maximum width. |
| ACC-03 | Signed-out visitors are sent to sign-in with a return destination and see no private account data. |
| ACC-04 | Loading, empty, request-error, save-error, saving, and save-success states are distinct and understandable. |
| ACC-05 | At 320px viewport width, neither page has page-level horizontal overflow and actions remain usable. |
| ACC-06 | Keyboard navigation has visible focus; inputs are labelled; status/error feedback is announced accessibly. |
| ACC-07 | The orders list uses the owner-scoped API and renders newest first. |
| ACC-08 | Cards show only fields returned for the order list; details show available item/address fields; unavailable product presentation data is omitted. |
| ACC-09 | Status labels distinguish Pending, Fulfilled, and Cancelled without implying unsupported shipping milestones. |
| ACC-10 | Track order opens the corresponding owned order detail route. |
| ACC-11 | No orders produces a clear empty state and a working Boutique link. |
| ACC-12 | The displayed order date and UTC order-number date prefix agree. |
| ACC-13 | The profile identity panel shows the customer's initial, name, email, Orders link, and address-section link. |
| ACC-14 | Name and phone are editable; email is labelled and read-only. |
| ACC-15 | Address is a single editable multiline field and persists through the existing API. |
| ACC-16 | A successful save persists only editable values for the authenticated customer and shows the server-saved values and success feedback. |
| ACC-17 | A phone shorter than 7 or longer than 30 trimmed characters is rejected client-side with an associated field error and no request. |
| ACC-18 | Load/save errors provide recovery and do not unnecessarily discard form values. |

## 9. Test cases

| ID | Steps | Expected result |
| --- | --- | --- |
| ACC-T01 | Open both account pages as an authenticated customer and use account navigation. | Correct routes open and active-page state follows the route. |
| ACC-T02 | Open either account route signed out. | Sign-in is required and no private data appears. |
| ACC-T03 | Load multiple owned orders. | Orders appear newest first with actual statuses and server totals. |
| ACC-T04 | Load a customer with no orders. | Empty state and Boutique action appear. |
| ACC-T05 | Simulate order-list and profile load errors. | Error state and retry/recovery action appear. |
| ACC-T06 | Load an order belonging to another customer. | Backend denies access and no other customer's data is shown. |
| ACC-T07 | Save valid name, phone, and address. | Server values appear; email is unchanged and read-only; success feedback appears. |
| ACC-T08 | Submit phone values outside the existing length rule. | Field error appears and no request is sent. |
| ACC-T09 | Navigate both pages with keyboard only. | Links, buttons, and form controls are reachable and show focus. |
| ACC-T10 | Display both pages at 320px. | No page-level horizontal scrolling; content remains usable. |
| ACC-T11 | Display an order near UTC midnight. | Displayed date agrees with the UTC order-number date prefix. |
| ACC-T12 | Render PENDING, FULFILLED, CANCELLED, PAID, and UNPAID combinations returned by the API. | Labels accurately represent persisted order/payment states. |

## 10. Dependencies

- Customer authentication and session state.
- Existing `/api/my` profile and order endpoints.
- Existing customer storefront routing, layout, and money formatter.

## 11. Approval gate

This v0.2 scope was approved by the user. It retains the current API and data model. No backend, migration, order-lifecycle, locale phone-validation, product-snapshot, or other storefront work is included.
