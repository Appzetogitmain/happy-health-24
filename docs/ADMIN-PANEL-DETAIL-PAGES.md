# Admin record pages: coverage and remaining work

Scope: clickable flows inside the admin sample UI. This inventory was checked against `frontend/src/admin/AdminRoutes.tsx`, `types.ts`, the admin seed/store, and the User, Partner, and Rider journeys listed in [ADMIN-PANEL-PHASE-PLAN.md](ADMIN-PANEL-PHASE-PLAN.md). It does not claim live cross-app updates or a production backend.

## Implemented record pages

Each route has a persistent URL, a return path, a missing-record state, related-record links where the fixture has a match, and access through the existing section role guard. Actions remain sample actions in local storage.

| Route | Current sections and action |
| --- | --- |
| `/admin/partners/:id` | Business/branches, document and check status, linked bookings/riders/ads, commercial terms, settlement/dispute summary, audit. Super admin can pause, blacklist, or restore an eligible listing with a reason. |
| `/admin/riders/:id` | Identity/vehicle, partner, documents/checks, assigned jobs, COD receipts and limit, audit. Authorized staff can block/unblock; operations can change sample duty. |
| `/admin/users/:id` | Customer and linked synthetic family profiles, bookings/issues/refunds/incidents, deletion requests and audit. Health summary requires an audit reason and can be hidden again. |
| `/admin/bookings/:id` | Parties, service/payment data, milestones, verified handshake status, refunds/payout/disputes, clinical note access, audit. Operations can select an eligible rider and use the approved cancellation rule. |
| `/admin/disputes/:id` | Patient and partner evidence, held payout, booking/refund links, audit. Finance can queue a sample refund or release a hold with a reason. |
| `/admin/escalations/:id` | SOS or misconduct record, owner, contact step, resolution, linked booking and audit. Operations/support can acknowledge then resolve with recorded evidence. |
| `/admin/finance/settlements/:id` | Gross, fee, tax lines, net payout, booking/partner/dispute links and audit. Finance can mark a ready payout paid in the sample ledger. |
| `/admin/support/:id` | Requester, internal notes, status, audit. Support can add a note, close with a reason, or reopen. |
| `/admin/finance/refunds/:id` | Amount, source, reason, customer/booking/payout links and audit. Finance can mark the queued sample refund processed. |
| `/admin/reviews/:id` | Flagged text, rating, partner/customer/booking links and audit. Support can keep or remove with a reason. |
| `/admin/deletions/:id` | Request, customer link, matching admin record counts and audit. Super admin can anonymize linked admin sample data with a reason. |
| `/admin/concierge/:id` | Request, callback, itemized cart, customer decision, payment sample status and audit. Concierge staff can complete the existing desk flow. |
| `/admin/live-trips/:id` | Route, driver/vehicle, booking, ETA, handshake status and audit. Operations can record boarding, drop-off or a reasoned no-accept event. |
| `/admin/content/camps/:id` | Event, capacity, aggregate counts, entered registration roster and audit. Links to the existing registration/attendance controls. |
| `/admin/content/ads/:id` | Partner, creative, district/slot, occupancy, charge/credit, visibility and audit. Links to the existing review/credit controls. |
| `/admin/directories/entries/:id` | Directory type, location, category, helpline, update date and sample audit. |
| `/admin/directories/blood/:id` | Licence, unit count, reported-chat count and audit. Staff can clear the sample report count with a reason. Chat contents are unavailable. |
| `/admin/directories/resale/:id` | Seller, condition, price, status and audit. Staff can approve or remove a pending sample listing with a reason. |
| `/admin/finance/commercial/campaigns/:id` | Offer type/discount, budget, spent/remaining, sample redemption and pause/resume controls. |
| `/admin/finance/commercial/bills/:id` | Partner, plan, period, amount and audit. Staff can move a due sample bill to grace or mark it demo paid with a reason. |
| `/admin/finance/commercial/memberships/:id` | Term, audience, staff-entered price and audit. Staff can activate or pause the sample offer with a reason. |
| `/admin/finance/cod/:id` | Recorded COD receipt, rider, amount, mode, staff-entered reference and audit. The finance COD tab now lists receipts after entry. |
| `/admin/finance/invoices/:id` | Document type, partner, period, amount, tax line and issue date; sample CSV export remains on the finance list. |
| `/admin/staff/:id` | Role, active status, sign-in data and linked staff actions; roster link opens its editor. |
| `/admin/staff/audit/:id` | Actor, role, exact stored target text, reason and health-access marker for a local audit entry. |
| `/admin/catalog/specialties/:id` | Care pillar, doctor count, disabled states, audit and reasoned sample availability action; links to the existing editor. |
| `/admin/catalog/lab-tests/:id` | Section, sample type, fasting, turnaround, MRP, audit and reasoned sample availability action; links to the existing editor. |
| `/admin/catalog/categories/:id` | Engine, delivery modes, Rx/package/OTP rules, admin-only state and audit. |
| `/admin/content/banners/:id` | Geo target, start date, sample status and audit; staff can activate or pause with a reason. |
| `/admin/content/translations/:id` | English, Hindi and Gujarati values, review count/status and audit; links to the existing language editor. |
| `/admin/content/templates/:id` | Channel, literal message preview, sample state and audit; links to the existing editor. |
| `/admin/content/legal/:id` | Version, date, summary and audit; full legal text is absent from the fixture. |
| `/admin/content/placements/:id` | Position and sharing rules, staff-entered base price, linked ads and audit; links to the existing placement controls. |
| `/admin/finance/commercial/plans/:id` | Staff-entered plan terms, assigned partners and audit; links to the existing rate editor. |
| `/admin/catalog/quick-actions/:id` | Shortcut order, category, admin-only visibility and audit; links to the existing reorder controls. |
| `/admin/branches/:id` | Synthetic branch identity, partner, location, service category, sibling branches and audit. Hours, branch staff and booking IDs are not in the fixture. |
| `/admin/vehicles/:id` | Synthetic vehicle identity, rider/partner links, rider-held compliance checks, matching sample trips and audit. There is no separate inspection history. |
| `/admin/family/:id` | Synthetic family identity, relationship, age band, account holder and exact-name sample bookings. Clinical and consent records are not invented. |

## Page audit by area

| Admin area | Record-level coverage now | Additional enterprise page or data needed |
| --- | --- | --- |
| Dashboard | Links to existing operational sections | Exact record links for each alert/chart drill-down; all chart totals from filtered rows. |
| Verification | Queue drawer, deep link by partner/rider ID, profile compliance tab | Document submission/version page with file preview and reviewer history; vehicle-level verification needs a vehicle entity. |
| Partners | Partner and synthetic branch pages | Branch staff roster, hours, permissions and service assignments need structured records. The existing partner `staffCount` remains an aggregate. |
| Riders | Rider and synthetic vehicle pages | Vehicle inspection, assignment history and job event timestamps need structured records. Vehicle compliance remains stored on the rider. |
| Customers | Customer and synthetic family-member pages | Consent versions, access grants and member clinical records need structured records. Family profiles contain only names, relationships and age bands. |
| Bookings | Dedicated booking page | Service-specific clinical/quote/parcel/trip panels need structured per-kind fields and event timestamps. Current booking shape is a common summary with `steps`. |
| Operations | Incident, concierge request and live-trip pages | Actual request attachments, full event timelines, location freshness and fare breakdown need structured sample fields. |
| Finance | Settlement, refund, COD receipt and invoice pages; rate section | Signed tax certificates, payment attempts and transfer evidence need structured fields before production-like detail can be shown. |
| Disputes/support | Dispute, ticket, review and deletion pages | Multi-message ticket threads, moderation appeals and deletion receipts need structured events and timestamps. |
| Content/promotions | Camp, ad, placement, banner, translation, template and legal-version pages | Reviewer and scheduling history need structured records; full legal text and media files are absent. |
| Catalog/directory | Specialty, lab-test, service-category, directory entry, blood bank and resale listing pages | Blood request URLs need structured records; real inventory and chat evidence are not in the current fixture. |
| Staff/audit | Staff profile and audit-entry pages | Permission-change history, session evidence and stable audit target IDs need structured records. |
| Reports/settings | Config forms and report tables | Saved report definitions, export history and config version detail need IDs and version history. |

## Next implementation phases

1. **Record navigation and consistency:** keep all list/detail links on canonical IDs, make dashboards and reports drill into those IDs, and show missing-record states for stale links. Check every sample action in its source list, linked page, dashboard count and audit history after reload.
2. **Operations and finance records:** extend existing record pages with actual attachment, event, payment-attempt and fare evidence only when structured demo data exists. Never invent an actual payment reference or GPS track.
3. **Commercial and content records:** add a placement-week calendar once records are keyed by week. Keep price/tax/benefit values staff-entered until approved, and follow [PROMOTIONS-PLAN.md](PROMOTIONS-PLAN.md) for slot/rotation and unused-day credit.
4. **Structured service records:** introduce a small category-specific fixture for doctor, pharmacy, lab and ambulance first, then the remaining categories. Each booking page should show eligibility, action, exception, money and completion evidence for its service.
5. **Governance:** extend the new synthetic branch, vehicle and family IDs with approved hours, assignments, consent grants and document versions before adding operational edits. String labels and aggregates cannot support those actions safely.

The existing admin store is a browser-local demo. Enterprise reliability, data isolation and cross-app state require a separate backend implementation and are outside the confirmed UI-only scope.
