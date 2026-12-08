# Account Pages Implementation Tasks

Owner: Vélora team  
Status: Implemented — verification pending  
Version: 0.2

## Decision

Scope confirmed by the user: use current account APIs and data only. Keep the single free-form profile address, current order/payment states, and available order summary fields. Do not introduce backend, database, migration, or lifecycle changes.

## Ordered tasks

| Order | Task | Requirement links | Depends on |
| --- | --- | --- | --- |
| 1 | Review and approve requirements.md and design.md. | ACC-01–ACC-18 | Complete — approved by user |
| 2 | Add account-scoped shared navigation and typography while preserving other storefront routes. | ACC-01, ACC-02, ACC-03, ACC-06 | 1 |
| 3 | Rebuild Your Orders with available summary fields, actual status labels, UTC dates, Track order route, and loading/empty/error states. | ACC-04–ACC-12 | 1, 2 |
| 4 | Align order detail status/payment presentation with values supported by the existing API. | ACC-08–ACC-10, ACC-12 | 1, 3 |
| 5 | Rebuild Profile with identity panel, read-only email, editable name/phone/free-form address, phone length validation, and save/load states. | ACC-04, ACC-13–ACC-18 | 1, 2 |
| 6 | Add responsive, keyboard, focus, label, and announcement treatments for both account pages. | ACC-05, ACC-06 | 2–5 |
| 7 | Inspect the diff and update this checklist with implementation and verification outcomes. Do not run tests unless separately requested. | ACC-01–ACC-18 | 2–6 |

## Completion recording

- [x] Task 1 — requirements.md and design.md approved by user
- [x] Task 2 — shared account navigation and scoped typography/styles implemented
- [x] Task 3 — order cards, current status labels, UTC dates, retry/empty states, and detail link implemented
- [x] Task 4 — order detail displays actual order/payment status and UTC date formatting
- [x] Task 5 — profile identity panel, fields, validation, recovery, and save states implemented
- [x] Task 6 — responsive layout, focus states, labels, and status/error announcements implemented
- [x] Task 7 — changed files inspected and checklist updated; automated/runtime checks not run
