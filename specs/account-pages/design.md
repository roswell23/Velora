# Account Pages Design

Owner: Vélora team  
Status: Approved  
Version: 0.2

## 1. Scope

Frontend redesign of `/profile` and `/orders`, with visual alignment of the existing `/orders/:id` detail page. The two supplied images are visual references for a restrained account area: warm ivory background, serif display headings, fine neutral borders, and concise white cards. The profile reference uses one multiline delivery-address field; the orders reference uses a compact card with date, order number, actual status, item count, total, and a tracking action.

This design uses only the current customer APIs and model fields. It adds no backend routes, database fields, order states, or product snapshots. Existing storefront pages and their behavior remain out of scope.

## 2. Visual system

- Playfair Display headings and Inter body text scoped to account pages.
- Background `#F7F6F2`; card `#FFFFFF`; text `#262522`; muted text `#5F5A50`; gold `#8C7750`; small gold text `#766138`; border `#E5E1D8`.
- Square cards, thin borders, generous spacing, and content width capped at 1040px.
- Use visible focus, labelled controls, and readable contrast. At phone widths, stack layouts and reflow card content with no page-level horizontal scrolling.

## 3. Shared account navigation

Provide VÉLORA, Boutique, Orders, and Profile links with semantic navigation and `aria-current="page"` on the active account destination. Keep the account navigation scoped so existing storefront navigation and shopping-bag behavior on other routes do not change.

## 4. Orders page and detail

- `OrdersPage` loads `/api/my/orders` and shows loading, retryable error, empty, and loaded states.
- A page heading reads “Your orders.” with the final word italic and gold.
- Each card shows UTC order date, order number, persisted order status, item-line count, server-provided total, and a Track order link.
- Do not add product imagery or size/color details to the list; the list response contains only `itemCount`. On `/orders/:id`, show the item names, quantities, prices, delivery address, and payment data returned by the existing detail endpoint.
- Track order opens the matching detail page. The detail page uses actual order states (`PENDING`, `FULFILLED`, `CANCELLED`) and payment state; it must not imply Confirmed, Shipped, or Delivered states.
- Empty state includes a Boutique link. Errors include retry.

## 5. Profile page

- `ProfilePage` loads `/api/my/profile` and shows loading, load error/retry, saving, save error, and saved feedback.
- Use a dark identity panel with initial, customer name and email, Orders link, and a link to the address section.
- The personal-information form contains editable full name and phone fields and a labelled read-only email field.
- The shipping section remains one multiline address input, matching the existing free-form `address` field. Do not split it into street/city/postal fields.
- Submit name, phone, and address only. Keep the draft if a save fails; on success, display the values returned from the server and announce confirmation.
- Validate phone using the existing trimmed length rule (7–30 characters); no country-specific pattern or normalization is added.

## 6. Data flow and states

1. Use the existing auth hook. While auth is loading, show an accessible loading state. If signed out, redirect to sign-in with the intended return route.
2. Read/write through the shared API client. Do not send a target customer ID; the server derives identity from the session.
3. Keep profile edit state separate from saved data, preserve it after failures, and update the auth display name after a successful save.
4. Use the server-provided order total with the existing money formatter; do not calculate totals in the browser.
5. Format `createdAt` in UTC to agree with the UTC date embedded by order-number generation.
6. Announce async loading and results with status/alert semantics and keep retry actions available.

## 7. Accessibility and responsive behavior

- Use semantic `nav`, `main`, headings, `article`, `form`, labels, links, and buttons.
- Ensure logical tab order and visible focus. Associate field errors/help with controls and set invalid state when applicable.
- Mark decorative icons as hidden from assistive technology; label icon-only controls.
- Stack the profile identity panel before forms on narrow screens. Reflow order-card metadata and actions without horizontal overflow.
- Preserve other routes' global typography and layout by scoping account styling.

## 8. Files expected to change

| File | Planned change |
| --- | --- |
| `client/customer/src/components/StorefrontLayout.jsx` | Add account navigation only where appropriate and expose active account route accessibly. |
| `client/customer/src/features/orders/OrdersPage.jsx` | Recompose list cards and loading, error, empty, and loaded states with current response fields. |
| `client/customer/src/features/orders/OrderDetailPage.jsx` | Align labels/progress presentation with actual order/payment fields; preserve actions and ownership enforcement. |
| `client/customer/src/features/profile/ProfilePage.jsx` | Add identity panel, grouped form, address anchor, validation, and save feedback using current API fields. |
| `client/customer/src/index.css` | Add account-scoped typography, layout, responsive, focus, and state styles. |
| `specs/account-pages/requirements.md` | Keep requirement scope aligned with this approved design after approval. |

No backend or database files are planned for this scope.

## 9. Review checklist

- The implementation uses only the documented current response fields.
- Owner-scoped API behavior and account redirects remain intact.
- The provided visual direction is recognizable at desktop and mobile sizes.
- The shared navigation does not regress non-account storefront routes.
- Keyboard focus, labels, async status announcements, and responsive behavior match requirements ACC-01–ACC-18.

## 10. Approval

This design and its matching requirements were approved by the user. The chosen scope retains the current data model and avoids backend changes.
