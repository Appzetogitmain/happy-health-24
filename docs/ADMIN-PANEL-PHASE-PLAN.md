# Happy Health 24: Admin panel completion plan

Working plan, 25 December 2026. Scope confirmed for this plan: **clickable UI flows on sample data**, across **all categories**, in the existing `frontend/src/admin` app. The user approved implementing the proposed business-model and promotions additions in the admin UI. Unspecified prices, taxes, credits, and operational policies remain configurable demo inputs or review states.

## 1. What “complete” means here

An admin flow starts from a visible list, alert, or deep link; opens the relevant record; shows the evidence needed to act; validates the action; asks for a reason or confirmation when needed; updates every related **admin demo record**; shows success or failure; and remains correct after navigation and reload. The next queue, badge, report, and audit entry must reflect the change. Empty, loading, error, rejected, expired, and already-completed states need usable exits. Every primary button must either do this or be clearly labelled as a preview/demo action.

The User, Partner, and Rider apps are reference journeys and sample-data sources. Their local AsyncStorage stores and the admin's localStorage store do **not** synchronize at runtime. This plan calls for aligned fixture identities and reviewable scenario scripts, not a fake claim that an admin click updates another device. Actual API, payment, GPS, messaging, document verification, and cross-app synchronization are outside this UI plan. Their UI states should still be represented accurately as sample outcomes.

Do not pick a tax rate, fee, legal wording, clinical approval, emergency protocol, or launch date from a document's **suggestion**. The user approved a full refund for cancellation at least two hours before every service. Later cancellations require review until their amount is specified.

## 2. Evidence and current state

| Source checked | What it establishes for this plan |
|---|---|
| [PROJECT-CONTEXT.md](PROJECT-CONTEXT.md), [SCREEN-MAP.md](SCREEN-MAP.md) | Four-sided marketplace, seven shared engines, 4-digit handshakes, licence expiry, dispute holds, Release 1 versus later categories, and named cross-app journeys. |
| [ADMIN-PANEL-SCOPE.md](ADMIN-PANEL-SCOPE.md) | Draft A1–K2 admin requirements, explicitly awaiting client approval. Its “proposed” rows remain proposals. |
| [CLIENT-QUESTIONS.md](CLIENT-QUESTIONS.md) | Unsettled operations, legal, safety, tax, and launch decisions. Suggestions are not decisions. |
| [BUSINESS-MODEL-PLAN.md](BUSINESS-MODEL-PLAN.md), [PARTNER-FUNCTIONALITY.md](PARTNER-FUNCTIONALITY.md), [PROMOTIONS-PLAN.md](PROMOTIONS-PLAN.md) | Detailed partner plans, delivery, settlement, ads, and service workflows, all drafts. The promotions plan adds admin work absent from A1–K2. |
| `apps/user/src/navigation/routes.ts`, `apps/user/src/screens/`, `apps/user/src/store/demo.tsx`, `apps/user/src/data/` | User UI covers 21 modules and nine booking kinds with local saved demo data. Health Locker, family/SOS, concierge, camps, quotes, directories, insurance, resale, and account deletion need admin counterparts or deliberate no-admin decisions. |
| `apps/partner/src/categories/registry.ts`, `apps/partner/src/engines/{flow,money}.ts`, `apps/partner/src/features/`, `apps/partner/src/lib/store.ts` | 17 partner categories, six work flows, category documents, roster, schedules, quotes, fleet, wallet, support, reviews, and promotions. Category switching seeds local work; approval and documents are not shared with admin. |
| `apps/rider/src/job-types/`, `apps/rider/src/features/`, `apps/rider/src/lib/{store,auth}.ts` | 11 job types, seven step kinds, onboarding, vehicle, cash, navigation, and support. The cash limit is a fixed demo constant; rider jobs and auth are local/mock. |
| `frontend/src/admin/{AdminRoutes.tsx,types.ts,store/,pages/}`, `frontend/src/App.tsx` | 18 admin route entries are present, counting login and the dashboard index. One localStorage demo store drives them. `/user`, `/partner`, and `/rider` web paths are informational shells. |
| `backend/src/modules/` | Only health and read-only platform config routes exist. The admin settings page does not update that config. Backend work is outside the confirmed scope. |

The separate `admin_panel_plan.md` open in the IDE described the original UI build. It is useful history, but its route list and completion claims are not the current implementation. `docs/FOLDER-STRUCTURE.md` is a proposed future layout; the actual code remains in `frontend/`, `backend/`, `shared/`, and `apps/`.

### Current problems that determine priority

1. **Sensitive actions can report completion without the underlying UI work.** Booking cancellation fills `refundAmount` but does not add a refund entry; dispute “refund” changes the settlement but does not add a refund; “Process deletion” only changes a request status; “Pay out” invents a UTR. The UI must describe these as **simulated** and keep the linked demo records consistent.
2. **Staff access is a preview.** Any nonempty email/password and any six digits log in; unknown staff become a super admin, inactive staff can sign in, and the top bar can switch roles. Route guard checks only pages; actions have no separate permissions. Sample mode needs a clear banner and action-level permissions for the demo.
3. **Verification is not evidence-based.** Document “preview” is a filename; status depends on seeded flags, not current dates; approval can restore a hidden/blacklisted entity without validating every required document or check. Partner/rider rejection reasons do not appear in those apps.
4. **The demo stores disagree.** User bookings, Partner bookings, Rider jobs, and Admin bookings use different IDs, people, and state machines. Admin “reassign” accepts any listed rider regardless of role, availability, or compliance. A small, explicit scenario fixture map is needed to review handoffs.
5. **Filters and reports overclaim.** Dashboard date/state filters do not change metrics, trend/category charts are hard-coded, and some reports combine unrelated seeded totals. CSV exports only settlement rows. Finance PDF buttons have no handler.
6. **Important admin surfaces are missing.** Partner ad approval/slot calendar; partner fee-plan edits; help-article editor; actual camp registration list; per-language review; regional specialty editor; lab category/test editor; pharmacy master restrictions; ambulance rate-card review; vehicle-level compliance; blood-request/chat-report review; and directory import from a real selected file.
7. **Several “publish/sync” labels are false in the UI demo.** Custom category, camp, banner, maintenance, service area, language, and web tracking changes affect only admin localStorage. Label previews honestly and show what the corresponding app would receive in a read-only sample preview.

## 3. Cross-app journey map and admin responsibility

| Journey in existing apps | Admin view/action needed for a complete demo | Scope source |
|---|---|---|
| User signup, consent, profile, family cluster, account deletion | User profile and family summary, consent version, privacy-gated records, deletion request/detail and simulated completion record | A5, G4, H6; User app |
| Doctor search, slots, video/audio/chat, clinic/home visit, prescription, rating | Specialty/region controls; doctor verification and fee/schedule snapshot; booking status, check-in, prescription access gate, no-show/reschedule/cancel, dispute, rating review | D1–D2, C, E, G; User/Partner/Rider |
| Pharmacy catalogue, prescription review, quotes, generics, order, delivery, refill | Pharmacy licence, medicine/restriction snapshot, quote decision, cart change approval, eligible delivery rider, pickup/delivery codes, COD/refund/settlement | C, D, E, F; User/Partner/Rider |
| Lab test/package, slot, collection, barcode, lab handover, report | Test/package admin list; lab/phlebotomist compliance, assignment and collection timeline, report privacy gate, recollection/late report, payout condition | C, D, E, F; User/Partner/Rider |
| Ambulance request, fleet dispatch, pickup/drop, fare, receipt | Vehicle/driver eligibility, rate card, no-accept escalation, live trip/OTP timeline, final fare reason, payment/refund, separate emergency guidance | C, E, F; User/Partner/Rider |
| SOS and home staff misconduct | Incident intake, urgency and contact details, assignment, notes, safety escalation, resolution evidence, audit history | E3; User/Rider |
| Concierge photo/voice request and cart payment | Request/attachment preview, claim/assign, call note, priced cart, send preview, patient decision/payment sample status | E2; User app |
| Health camp banner and “I Will Join” | Draft/preview/publish, target/slot, registrations, capacity/waitlist, attendance, completion | H3–H4; User app |
| Partner onboarding, multi-service setup, branches, staff, vehicles | Service-specific verification, branch/owner/manager context, staff and vehicle links, listing state and expiry, approval/rejection feedback preview | C1–C9; Partner/Rider |
| Rider job, online status, documents, cash, wallet | Eligible job assignment, expiry/vehicle block, COD threshold and settlement proof, status and task history | C7, E4, F8; Partner/Rider |
| Partner plan, wallet, dispute, support, review, promotions | Fee-plan and effective date preview, payout/dispute links, ticket/review moderation, paid-ad approval and slot calendar | F, G; business/promotion drafts |
| Later user services and seven engines | Category-specific required documents, modes, steps, money/approval fields and the corresponding moderation/operations queue | D5–D8, I, E6; all three apps |

## 4. Page-by-page completion backlog

Each row names the **current sections** followed by the smallest complete UI flow. A suggested new section is explicitly marked “proposed.” Route paths below are current routes; add a route only if a tab or drawer cannot make a reviewable flow.

| Page and current sections | Required clickable flow and finish state | Evidence / phase |
|---|---|---|
| `/admin/login`: credentials, demo role, OTP | Show demo identity clearly; validate against sample active staff; let a demo staff member complete both steps, recover from errors, sign out; remove arbitrary role escalation from the normal UI or confine it to an obvious demo preview. Handle direct links and forbidden routes. | `AdminLoginPage`, `adminStore`; P1 |
| Shell: sidebar, mobile drawer, top bar, role preview, reset, theme | Active route/section breadcrumbs, queue counts from current state, accessible drawer/keyboard focus, confirmation for reset, role-aware navigation **and buttons**, safe narrow-screen tables. No hidden action accessible by deep link. | `AdminLayout`, `AdminRoutes`, `components/ui`; P1 |
| `/admin`: KPIs, date/service/state/district filters, trend, category share, expiry, escalations | Derive every card/chart/list from the same filtered sample records; distinguish booking value from collected revenue; link every attention row to an exact record; show zero/empty states and as-of date. | `DashboardPage`; P2 |
| `/admin/staff`: roster, add, active toggle, audit tab | Add/edit role and staff state, email uniqueness and validation, confirmation on suspension, current-account guard; filter audit by date/actor/action/sensitive access, open full entry; all sensitive actions record immutable-looking sample entries. | `StaffAndAuditPage`; P1 |
| `/admin/verification`: pending/expiring/expired/all tabs, checks, documents | Add rejected/renewal states, category/role filters, actual document preview from safe sample files, required checklist per category/vehicle, check result details, approval/rejection reason, renewal resubmission and eligibility outcome; partner/rider status preview. No approval that bypasses an expired prerequisite. | `VerificationPage`; P3 |
| `/admin/partners`: listing, branches/performance, approve/pause/blacklist | Detail tabs for business, services, branches, documents, roster, bookings, fees, disputes and listing history; require reason and confirmation for pause/blacklist/forfeit; show affected bookings/ads/payouts; restore only if eligibility checks pass. | `PeopleDirectoriesPage`; P3/P5 |
| `/admin/riders`: roster, vehicle, online, cash, block toggle | Rider detail with partner link, role, verification, assigned vehicle/documents, online/job/COD state; block/unblock with reason and eligibility; surface reassignable jobs and partner-facing consequence preview. | `PeopleDirectoriesPage`; P3/P4 |
| `/admin/users`: patient/family/counts, gated locker summary, deletion status | User detail with family memberships, booking/issue/SOS links, consent and share history; expose minimum personal data in list; time-limited reason-gated clinical preview with sample access log and close/re-mask control. | `PeopleDirectoriesPage`; P3/P6 |
| `/admin/bookings`: nine-kind search, payment, OTP, steps, clinical note, reassign/cancel | Search/filter by kind/status/date/location/party; one detail timeline with source and timestamp; eligible assignee picker; cancel/reschedule/reassign review with reason, effect preview and sample linked refund/notification event; show code **status**, not the secret code, to routine staff. Service-specific subpanels in section 5. | `BookingsPage`; P4/P7 |
| `/admin/concierge`: request list, summary, cart items, send | Claim/assign, view image/play real sample audio or clearly labelled transcript, callback attempt note, add/remove validated catalogue items and slot, send preview, patient accepted/declined/paid simulation, reopen correction history. | `OperationsSubPages`; P4 |
| `/admin/live-trips`: route, driver, codes, ETA | Live sample event controls for request/accepted/en route/boarded/dropped/no accept/cancel; map or route preview labelled sample, vehicle/driver link, stale-location indicator, fare and exception links. Keep ambulance and hearse distinct. | `OperationsSubPages`; P4/P7 |
| `/admin/escalations`: SOS/misconduct list, resolve | Severity queue, incident detail, owner/acknowledgement, contact attempts, location freshness, linked booking/partner/rider, notes and safe resolution reason; cannot close open SOS by a single unreviewed click. | `OperationsSubPages`; P6 |
| `/admin/catalog`: specialties, lab tests, quick actions, category builder | Specialty/subspecialty create/edit/approve/region preview; lab section/test/package fields and enable state; quick-action reorder; builder draft/validate/preview/activate with only supported engine modes and step kinds. A User-home preview is conditional on Q11. Add pharmacy restriction/master and ambulance vehicle/rate-card tabs only where admin ownership is approved. | `CatalogPage`; P5/P7 |
| `/admin/finance/settlements`: settlements, rates, COD, refunds, invoices | Settlement detail and hold cause; per-partner fee-plan/effective date sample editor; rule validation and version history; COD receipt entry and ledger; refund request/processed/failed sample states linked to booking; working preview/download for invoice/certificate (or disabled with reason); no invented real bank reference. | `FinancePage`; P5 |
| `/admin/disputes`: disputes, support, reviews, deletions | Dispute evidence/partner reply/decision reason, held amount and linked refund or release event; support assignment, messages and closure; moderation evidence/reason/appeal state; deletion impact preview and sample completion receipt. Add help articles if G2 is approved. | `DisputesSupportPage`; P6 |
| `/admin/content/languages`: translations, banners, camps, templates, legal | Per-language key edit/review with reviewer and fallback preview; banner draft/target/preview/schedule; camp details/registration/attendance; message variables/channel preview; legal document version/approval/consent preview. Partner ads are a separate proposed approval/slot section. | `ContentPage`; P5/P7 |
| `/admin/directories`: directory, mediclaim, blood, resale, upload preview | Choose actual CSV/Excel sample file, map/validate/preview rows, append/update decision and import result; entry detail/edit; insurer/hospital link fields; mediclaim module preview; blood request and reported-chat case review; resale evidence/reason. | `DirectoriesAndBloodPage`; P7 |
| `/admin/settings`: tracking, min versions, maintenance, service areas | Edit/validate/publish sample setting version; service area add/edit/pause with overlap preview; web tracking **admin-demo preview** explicitly distinguished from backend config; maintenance/version impact preview and rollback. | `SettingsAndReportsPage`; P5/P8 |
| `/admin/reports`: totals, partner performance, CSV | Date/location/service filters shared with cards and rows; bookings, collected payments, payouts, tax, refunds and partner performance each have a drill-down and matching export; CSV escaping/spreadsheet safety; no “Excel” claim if only CSV. | `SettingsAndReportsPage`; P8 |

## 5. Service-specific detail in the shared admin pages

The common booking/verification/finance/detail shell should show the fields that exist for each service. Reuse the existing admin table, drawer, badge, and modal patterns. Do not create 17 copies of those components.

### Phase 4: the four current Release 1 services

| Service | Intake and eligibility | Booking detail and actions | Completed demo outcome |
|---|---|---|---|
| Doctor: video, audio, chat, clinic, home | Council registration and degree, specialty/subspecialty, mode, fee, slot, clinic/branch, patient consent and optional shared records | Booking time/beneficiary, provider response, check-in or visit start/end, call/chat state, no-show, prescription and lab advice behind health-access gate, reschedule/cancel/rating/dispute | Appointment ends with prescription/record and invoice previews, correct status and sample payout readiness. Home visit can show a linked Rider job only when that route is chosen. |
| Retail pharmacy: direct order and quote/bid | Drug licence and pharmacist, Rx requirement, stock, delivery area and price/fee, quote invitation and deadline | Rx check/re-upload/reject, quote comparison, generic/cart change awaiting patient choice, pack, eligible rider assignment, pickup/delivery handshakes, COD or paid, failed delivery/return | User choice is visible before packing; delivered or returned order produces coherent COD/refund/settlement sample state and refill source. |
| Laboratory: centre and home collection | Lab certificate and pathologist, test/package, sample preparation, report time, collection slot capacity, eligible phlebotomist | Assignment, arrival/collection/barcode, lab drop-off, rejected sample/recollection, delayed report, signed report behind access gate | Completed report/Health Locker preview, report timestamp and payout eligibility; rejected sample remains open for recollection. |
| Road ambulance: immediate and scheduled | Vehicle type and compliance, driver/paramedic, rate card, location/availability, response timer | Offer/accept/no-accept, route/ETA, pickup/drop handshake, distance/wait/toll and variance reason, payment at drop, receipt, incident link | Trip and receipt match fare evidence; no-accept state displays the 108/112 guidance from the User journey. Payment never blocks dispatch in the demo. |

### Phase 7: the remaining Partner categories and User/Rider journeys

These are **UI coverage targets**, not a decision to launch every category. Category configuration in `apps/partner/src/categories/registry.ts`, User service screens/data, and Rider job steps define the sample fields. Show a category only when the sample scenario supports its workflow; mark unavailable actions as such.

| Partner category / linked User journey | Engine and admin detail to complete | Rider / moderation link |
|---|---|---|
| Wholesale pharmacy / central warehouse medicines | Order and delivery: warehouse licence, coverage, stock, longer delivery promise, invoice, refund/return and settlement detail; User list/checkout alignment | Delivery assignment and handover where applicable; unresolved warehouse launch is a decision gate. |
| Radiology | Appointment: modality, facility licence, preparation, slot, report and privacy gate; reconcile missing explicit User SOW module | Collection/transport only if defined for a selected service. |
| Blood bank / donor and request | Request and quote: verified bank/licence, inventory freshness, patient request and doctor slip, donor contact consent, request status | Review reported chat, block misuse, keep safety and donor contact data restricted. |
| IVF | Appointment: clinic/doctor verification, consult/packages, consent and follow-up, restricted content/claim review | No generic rider assignment unless service needs home work. |
| Oxygen | Rental, deposit and refill: cylinder/concentrator type, deposit, refill due, delivery, pickup/return, damage/deposit adjustment preview | Oxygen delivery job with OTP/checklist/cash, compliant vehicle/staff. |
| Nursing and caretakers | Shift and package: qualification/police check, roster, shift schedule, attendance and start/end code, replacement, misconduct | Nursing-care job, incident linkage and payout/partial-shift preview. |
| Rehabilitation | Shift and package: therapy plan, session count, attendance, reschedule and completion | Rehab-therapy job and staff qualification. |
| Hospitals and PM-JAY directory | Directory: hospital category, eligibility/helpline/source/last-updated, referral or appointment where supported; bulk import audit | No rider flow by default. |
| Mediclaim / insurer | Request and quote: directory, inquiry/renew/move, quote and status; clearly distinguish licensed intermediary responsibility from sample UI | No rider flow. Rates and legal route remain undecided. |
| Equipment purchase, rental, buy-back, resale | Order / rental / quote: listing and condition moderation, deposit, installation, return, buy-back offer and settlement | Equipment-delivery job, installation and return handshakes. |
| Hearse van | Trip dispatch separate from road ambulance and 108/112: vehicle/driver compliance, respectful trip details, pickup/drop and receipt | Hearse-van job; naming conflict remains a decision gate. |
| Therapies, holistic care and gym | Appointment or shift/package by offering: mode, duration, package/session attendance, provider qualification, region | Holistic-therapy job for home sessions; confirm disputed consultation/home-slot rules. |
| Other Healthcare Services | Approved engine template: clinic/home/pickup-drop, Rx/equipment/nursing rules, supported OTP points, pricing and Rider-step preview | Other-doorstep job only for compatible steps; do not claim arbitrary runtime categories work in the current apps. |

The User app also exposes optician, hearing aids, orthotics, sleep tests, dialysis, home ICU, and service resale paths through shared service data. The category-builder review must map each to its engine, provider eligibility, booking timeline, finance rule, and any field job before labelling the admin preview complete. Some do not have a dedicated Partner `CategoryId` or Rider `JobType`; record that mismatch in the fixture matrix rather than inventing a provider or job.

## 6. Phase plan and acceptance gates

No calendar duration is assigned because team size, scope approval, and final business rules are unknown. Phases are ordered by dependency. Each phase is one reviewable demo increment and includes the relevant admin UI, sample fixtures, and a small meaningful check for non-trivial rules.

### P0 — Baseline and scenario contract

**Touch:** `docs/` plan/decision log; `frontend/src/admin/types.ts`, `store/seedData.ts`; User/Partner/Rider fixture references only when necessary for aligned scenarios. Preserve the user's currently staged Partner/Rider work.

- Inventory every visible admin button/tab and label it working, preview, or dead. Give each a destination state and expected linked records.
- Create a compact fixture crosswalk for one Doctor video, clinic and home case; one Pharmacy direct and one quote case; Lab centre/home; Ambulance accept/no-accept; onboarding/rejection/expiry; dispute/refund; COD; concierge; SOS; camp; and one example per later engine. Use stable IDs across admin fixture records and a documented mobile-screen reference. Do not imply local stores synchronize.
- Define UI-only invariants: one booking ID per case, one timeline, explicit actor/time on transitions, no released payout on an open dispute, no approved listing with failed mandatory compliance, no processed refund without a corresponding demo refund record, and no deletion “complete” without a sample impact summary.
- Mark every draft-only requirement as pending decision. Write test walkthroughs before changing high-risk demo actions.

**Exit:** A reviewer can pick a scenario ID and locate its User, Partner, Rider (if any), and Admin screens and expected end state. No existing sample data is silently destroyed by a store schema change; reset/migration behavior is documented.

### P1 — Honest demo access, navigation, and common action patterns

**Touch:** `AdminLoginPage`, `AdminLayout`, `AdminRoutes`, `adminStore`, shared admin `ui.tsx`, staff/audit page, sample staff and audit fixtures.

- Make login and role preview coherent with the sample roster. Keep role switching only as a marked demo tool, with no route or action privilege leakage. Add per-action permission checks in the UI for approval, money, records, deletion, content publishing, and staff changes.
- Add common confirmation, reason, result, and disabled/loading patterns; use these for destructive/sensitive simulated actions. Keep keyboard focus and screen-reader names correct on drawers/modals.
- Make audit entries stable and inspectable. Log the action's actor, role, target ID, reason, timestamp, and before/after summary; filter the audit page. Mark audit as **demo log**, since localStorage is editable.
- Staff create/edit/suspend flows validate email uniqueness and protect the active sample account. Reset sample data requires confirmation and explains what local demo changes it clears.

**Exit:** A sample Verification role cannot perform a Finance action through navigation or a drawer; an inactive sample staff member is refused; every sensitive action has an audit row; a keyboard-only reviewer can complete login and close a drawer.

### P2 — Reliable dashboard and triage

**Touch:** dashboard, current admin fixture timestamps, reusable filters and route links.

- Derive filtered KPIs, trend and category share from sample bookings/settlements, with a stated definition of gross booking value, collected payment, refund and pending payout. Use a fixture “as-of” date so tests and demo counts do not drift.
- Make date, service, state, and district filters affect all relevant panels together. Counts must match drill-down lists. Show “no data” instead of stale charts.
- Build a single needs-attention queue linking directly to a verification document, dispute, incident, concierge request, or held payout. Provide age/urgency and owner where the sample record supports it.

**Exit:** Changing any filter updates every dependent number/chart/list; following an alert opens the exact record; a zero-result combination is usable.

### P3 — People, evidence, verification, and expiry

**Touch:** verification, Partners/Riders/Users pages, shared checklist definitions/fixtures, document samples, staff audit.

- Give each Partner service and Rider role a checklist from the app registries. Review business, branch, bank/tax check status, document image/PDF sample, issuer/number/expiry and required vehicle or staff link. Distinguish automatic-check result from a manual reviewer decision.
- Add pending/rejected/expiring/expired/renewal queues. Derive expiry status from the fixture as-of date; simulate 30/15/7 reminders; show listing/job block consequence. Rejection requires reason, revised upload preview, and second review.
- Finish Partner and Rider detail drawers, including branch, staff/vehicle, bookings, compliance and listing history. Pause, block, restore, blacklist, and forfeit require eligibility/impact preview, reason, confirmation, and audit. Do not let document approval automatically undo an independent manual blacklist.
- Complete User detail with family/booking/SOS/deletion links and reason-gated clinical summary. Keep clinical content hidden in search/list/export, with re-mask on close.

**Exit:** An expired ambulance vehicle cannot be offered in the sample dispatch picker; a rejected pharmacist certificate cannot make a pharmacy visible; renewed and approved evidence reopens only eligible listings; a sensitive view produces an access log.

### P4 — Release 1 operations, concierge, dispatch, and booking corrections

**Touch:** Bookings, Concierge, Live trips, service-specific demo fixtures, eligible assignment rules, linked sample notifications/refunds.

- Implement the four service overlays in section 5 on the existing booking detail. Filter/paginate locally where needed, maintain a coherent timeline, and drill to the matching partner/rider/user/finance record.
- Reassignment searches only eligible, active, correctly skilled staff/vehicles and shows prior/new assignee plus user/partner impact. Cancellation shows the confirmed full-refund rule before the two-hour cutoff; later requests go to review until their charge is specified. Reschedule and no-show terms remain undecided. Never promise a real refund.
- Concierge moves from new → claimed → callback attempted → cart ready → sent → accepted/declined → paid/cancelled in the admin demo. Use a playable fixture or a labelled transcript for voice evidence. Restrict cart choices to supported service/test/medicine fixtures and reflect patient edits.
- Trip monitor has deterministic sample event controls for dispatch, location freshness, pickup/drop, final fare and no-accept fallback. Emergency contact guidance is always accessible. Complete failed delivery, lab recollection, doctor no-show, and provider cancellation exception cases.

**Exit:** For each Release 1 scenario, a reviewer can traverse intake, assignment, service, exception, completion, and linked admin financial/support status without a dead button or contradictory state. No dispatch to blocked people or vehicles.

### P5 — Catalog, settings, content, and finance rules

**Touch:** Catalog, Content, Settings, Finance, demo catalogs/rates, User/Partner/Rider preview fixtures.

- Finish specialties/subspecialties/region, lab sections/tests/packages, quick actions, and service builder as draft → preview → activate. Validate duplicate names, missing required fields, invalid mode/engine combinations and unsupported rider steps. Show linked state inside admin only, per Q11.
- Build editable sample service-area, maintenance, app-version and web-tracking settings with input validation, impact summary and history. State plainly that `backend /api/v1/platform/config` is independent of admin demo state.
- Add Partner plan and per-partner fee editor only after its approval decision; show effective date and sample before/after settlement. Confirm rate/tax fields before representing calculations as approved. Keep money in paise in demo calculations and reconcile displayed lines.
- Complete settlement hold/release, COD receipt, refund status, and invoice/certificate preview/download states. Replace random “UTR” with an explicitly labelled demo reference. A settlement cannot be paid while disputed; a COD balance clears only with a recorded sample receipt.
- Finish translation per language, banner scheduling, camp registration/attendance, templates and legal versions. A “reviewed” flag applies only to the chosen language and version. Keep medical/legal fallback to English until its sample review is marked.

**Exit:** A changed fixture rule updates its preview and the matching admin financial/content rows; invalid input is rejected; linked settlement/refund/COD totals reconcile; publishing a draft has an auditable sample version.

### P6 — Disputes, support, reviews, deletion, and safety

**Touch:** Disputes/Support, Escalations, Users/Bookings/Finance linked states, sample evidence/notes.

- Dispute: intake → payout hold → partner response/evidence → reviewer decision with reason → simulated refund or release → notices and audit. Support tickets have owner, conversation, status and reopen; help articles are conditional on G2 approval. Ratings have flag evidence, keep/remove reason, and a reviewable outcome.
- Account deletion: list data categories and linked bookings/settlements/records that the sample request affects; require confirmation; produce an explicit demo receipt and anonymized/deleted sample fields according to an approved policy. Until the policy exists, do not offer a misleading “processed” button.
- Safety: SOS/misconduct incidents show source, time, location freshness, contact attempts, assigned responder, linked people and notes. Resolve only with a reason and a recorded sample outcome; show escalation/reopen. Keep 108/112 guidance visible for ambulance/SOS cases.

**Exit:** A dispute immediately shows one held payout and cannot simultaneously show a completed payout; a resolved refund creates a refund item; support/review decisions are visible in their own queues; deletion and SOS cannot be closed with a single unsupported status flip.

### P7 — Later-category operations, directories, and promotions

**Touch:** Category builder and catalog, Bookings/Verification/Operations/Finance overlays, Directories/Blood, Content/Promotions sample surfaces. Touch the Partner/Rider/User fixture maps only to align the demo examples; do not implement live service delivery.

- Add one complete admin sample journey for each category in section 5, grouped by the existing engines. Reuse queue and detail components; add category fields only where the User/Partner/Rider UI or approved scope needs them.
- Finish selected-file CSV/Excel import preview for PM-JAY, hospitals and insurers: choose file, validate header/rows, show added/updated/skipped/errors, apply/undo the sample import and display source/date. Do not claim 148 rows were imported when only one demo row was added. Make Mediclaim toggles affect the admin preview and show any unavailable user path.
- Blood requests, bank units and reported chats need case detail, evidence and moderation outcome. Resale needs seller/item evidence, approve/remove reason and preview.
- **Proposed, approval gate:** Partner promotions require placement/price/slot calendar, waitlist, ad content checklist, approve/reject/fix, pause/credit preview and performance. Keep ads off emergency, prescription, report and payment screens in the sample preview. The current generic admin banner table cannot review Partner `PromoAd` records.

**Exit:** Every later category has a valid intake → admin decision → booking/job or directory result → support/finance closure sample walkthrough. Unsupported cross-app capability is identified in the UI instead of claiming a category is live.

### P8 — Reports, responsive review, and final UI walkthrough

**Touch:** Reports, all admin pages, navigation/components, docs scenario matrix, focused UI checks.

- Make each report filter, summary, detail and export use the same sample records. Escape CSV cells and prevent spreadsheet formula execution. Label CSV as CSV. Provide the exported date range, timezone, service and as-of time.
- Review every route/tab/drawer at desktop, tablet and narrow mobile widths; light/dark, large text, keyboard navigation and screen-reader labels. Check loading/empty/error states and browser back/direct links. Use the existing visual language and avoid a wholesale redesign.
- Run the scenario checklist: Release 1 core journeys, all later engines, verification renewal, blocked dispatch, dispute hold/refund, COD receipt, SOS, deletion, promotions if approved, and reports. Do one small automated assertion for each non-trivial shared rule; use manual walkthroughs for visual behavior.
- Update the admin scope/screen map **only to record approved decisions and actual completion**. Keep draft and proposed work visibly marked as such.

**Exit:** No primary admin UI action is inert or falsely claims a real integration; all page/section scenarios pass, counts and linked records agree, and the repo's frontend type/build check passes.

## 7. Walkthrough checklist for each phase review

Use stable fixtures. Record the starting sample state, clicks, expected final state, and every linked admin row. These checks are about UI behavior; they are not assertions that a real user, bank, doctor, or ambulance received anything.

| Scenario | Required admin walkthrough |
|---|---|
| Staff access | Sign in as each of seven sample roles; follow a direct forbidden URL; attempt a restricted action; suspend a sample staff account; inspect the audit entry. |
| Partner onboarding | Open a multi-service Partner application, inspect branch and category documents, reject one item with reason, preview the Partner status, submit a revised sample, approve, then verify listing eligibility. |
| Expiry | Advance fixture date through 30/15/7 reminders and expiry; verify Partner listing/Rider vehicle block and dispatch exclusion; approve renewal; ensure manual pauses/blacklists remain in force. |
| Doctor video/clinic/home | Review booking and beneficiary, consent and record-access reason, visit/call events, prescription, rating, invoice and payout state; run no-show and reschedule/cancel branches. |
| Pharmacy direct/quotes | Review Rx, send sample re-upload request or approve, compare quote, await cart/generic acceptance, assign eligible rider, record pickup/delivery, COD/online result, failed delivery and refund/dispute branch. |
| Lab centre/home | Confirm test/package/slot, assign eligible phlebotomist, follow collection/barcodes/drop-off, reject sample and recollect, preview report behind reason gate, check payout timing. |
| Ambulance | Dispatch only compliant fleet, accept and board/drop, inspect ETA/fare variance/receipt/payment, then repeat with no vehicle acceptance and visible 108/112 guidance. |
| Concierge | Claim request, open sample photo/audio evidence, add supported items/slot, send cart preview, simulate accept/pay, then revise and resend another sample. |
| Dispute/refund | Raise sample issue, see one payout held, inspect provider evidence, choose reasoned decision, see matching settlement and refund status, then export a reconciled report. |
| COD | Reach cash limit in a sample Rider job, see next cash offer excluded, enter settlement proof, see rider/partner/admin balances and unblock in the admin preview. |
| SOS/misconduct | Open live incident, log acknowledgement and contact, inspect linked booking/person, escalate or resolve with reason, reopen and inspect history. |
| Camp/translation/legal | Publish one validated sample version, register attendees to capacity, mark attendance, review one language only, inspect fallback and legal-consent preview. |
| Later service engines | For appointment, order, trip, quote, rental, shift, and directory examples, walk through configuration, eligibility, intake, status, completion/exception and linked finance/support preview. Repeat category-specific checks from section 5. |
| Directory/blood/resale | Import a chosen sample file with valid and invalid rows, apply only accepted rows, inspect last-updated; resolve a blood chat report and a resale moderation case with reasons. |
| Promotions, if approved | Submit a Partner sample ad; inspect slot, content and prohibited-placement checks; reject/fix/approve, pause and preview credit; review placement metrics and waitlist. |
| Reports | Change all filters, drill into rows, export, and reconcile downloaded values with on-screen totals and the scenario fixture. |

For each action, also check reload, browser back, duplicate click, invalid input, already-resolved item, missing linked record, role restriction, keyboard-only use, narrow screen, and reset to seed data. Put only meaningful shared-rule checks into automated tests; a test that repeats the exact JSX branch is not useful.

## 8. Decisions and boundaries to resolve before implementation

**Resolved for the admin demo:** Q2 proposed business-model additions and Q3 paid promotions are in scope as UI flows. Commercial amounts remain staff-entered until approved. Promotions use the placement, slot, rotation, capacity, timing and unused-day credit suggestions in [PROMOTIONS-PLAN.md](PROMOTIONS-PLAN.md); district base price A remains staff-entered. Q4 has a full-refund rule when cancellation is at least two hours before service start; late cancellation remains a review request. Operations/support may resolve sample SOS cases, and only a super admin may anonymize a deletion request. Q11 is admin-only linked sample state, without User/Partner/Rider preview screens. Other tax, clinical, legal and operational choices listed below remain undecided.

The code and docs do not answer these. The plan deliberately leaves them open. A phase can still build a clearly labelled sample preview, but it cannot claim the real business rule or a final approved screen until the relevant answer exists.

| ID | Decision required | Blocks / reference |
|---|---|---|
| Q1 | Has [ADMIN-PANEL-SCOPE.md](ADMIN-PANEL-SCOPE.md) been approved? Which “Proposed” A1–K2 items are in scope? | Final page/action scope, roles, support articles, metrics; `CLIENT-QUESTIONS` #3. |
| Q2 | Are the draft [BUSINESS-MODEL-PLAN.md](BUSINESS-MODEL-PLAN.md) additions committed for the admin UI: three plans, subscription billing, coupons/referrals, membership, platform rider pool? | P5/P7 finance and content surfaces. |
| Q3 | Are paid Partner ads in [PROMOTIONS-PLAN.md](PROMOTIONS-PLAN.md) included now, and which placement, slot, rotation, price, waitlist, review and credit rules are approved? | P7 promotions queue and previews; Promotions decisions #1–6. |
| Q4 | What are the approved cancellation/no-show/reschedule, delivery fee, patient fee, COD and refund rules by service? | P4/P5 review amounts and action text; `CLIENT-QUESTIONS` #24–26. |
| Q5 | Which fee/tax basis, rate, effective date, settlement cycle and doctor-fee wording have been confirmed by the client's CA/lawyer? | P5 calculations, invoice labels, payout previews; `CLIENT-QUESTIONS` #19–22, Business Model sections 4–6. |
| Q6 | Who may see clinical records and for what reasons; how long is the demo reveal visible; who approves/executes account deletion and what must be retained? | P3/P6 privacy and deletion UI; Admin A5/G4 and legal/consent policy. |
| Q7 | Who owns SOS and misconduct response, what is the acknowledgement/escalation/closure policy, and what may the UI promise? | P6 incident handling; `CLIENT-QUESTIONS` #16, #27. |
| Q8 | Which later categories are enabled in the UI demo and which need a dedicated Partner/Rider path? Resolve radiology User route, doctor home visit app, rider ownership, hearse name and phone visibility. | P7 category mapping; `CLIENT-QUESTIONS` #6, #10–15. |
| Q9 | What is the review authority for translations, medical claims, ads and legal versions? Which languages may display content beyond English? | P5/P7 publishing gates; `CLIENT-QUESTIONS` #5, #23. |
| Q10 | What is the minimum evidence/checklist per service, vehicle and staff role, and which automatic checks are actually shown as passed versus pending? | P3/P7 verification; Partner registry is a UI draft, not an external verification result. |
| Q11 | For the UI-only walkthrough, should admin provide read-only previews of changes in User/Partner/Rider apps, or is an admin-only linked demo state sufficient? | P0 fixture presentation and P5/P7 preview surfaces. |

### Explicit exclusions from this plan

- No backend endpoint, database migration, webhook, real OTP, payment/payout/refund, external KYC, GPS, call, SMS/WhatsApp, push, or live cross-app update.
- No move to the proposed monorepo layout in `docs/FOLDER-STRUCTURE.md`; no new dependency or duplicate per-category page until the current components prove insufficient.
- No production claim for encryption, immutable audit, legal compliance, verified translations, or stored medical records from sample UI behavior.

## 9. Implementation scope and review risks

### Implementation checkpoint, 25 December 2026

Record-page coverage added after the first checkpoint is tracked in [ADMIN-PANEL-DETAIL-PAGES.md](ADMIN-PANEL-DETAIL-PAGES.md). The admin sample UI now has 38 record routes across people, operations, finance, cases, catalog, content, directories and staff. Synthetic branch, vehicle and family-member identities were added after the user approved realistic sample records. The remaining page types and fixture fields are listed there; this checkpoint does not close the P0–P8 exit gates.

This checkpoint is an incremental admin demo build, **not the P0–P8 exit gate**. The frontend production build and focused rule tests pass. No live cross-app or backend behavior was added.

| Phase | Working in the current admin demo | Still needed for that phase's exit |
|---|---|---|
| P0–P1 | Active sample-staff login, direct-route guard, no role switch, role checks on sensitive partner/rider/booking/dispute actions, staff email and self-suspension guards, reset confirmation. | Scenario fixture matrix, complete action permission audit, audit before/after detail, keyboard and narrow-screen review. |
| P2 | Filtered booking dashboard metrics/charts and date-derived expiry alerts. | One unified exact-record attention queue and full alert drill-down coverage. |
| P3 | Date-derived document status, renewal expiry input, blocked dispatch, reasoned partner/rider actions, health-summary remask, and partner/rider/customer plus synthetic branch/vehicle/family record pages. | Service/vehicle checklists, real safe sample document previews, rejected-document resubmission, consent and assignment history. |
| P4 | Eligible rider picker, reasoned cancellation with two-hour full-refund sample state, late-review ticket, concierge decisions, sample trip events, staged SOS resolution. | Reschedule/no-show rules, four complete service overlays, assignment impact preview, delivery/recollection/fare exceptions. |
| P5 | Specialty/lab editors, admin-only category drafts, commercial program forms, demo COD receipt and refund processing, sample translations, camp roster, template editing, settings areas. | Rate version and tax review, complete per-partner billing and platform rider ledger, legal-version review, all catalog validation and finance drill-down. |
| P6 | Linked dispute/refund resolution, support/review reasons, demo user anonymization, incident acknowledgement. | Support conversation and reopen, deletion retention rules and full privacy impact, incident escalation/reopen. |
| P7 | Selected-file CSV directory import, blood/resale moderation, Partner ad placement/approval/waitlist/credit demo. | Every later-category scenario, directory import undo, ad-view events and full slot calendar, rider pool onboarding and payout samples. |
| P8 | Filtered report rows/export with CSV formula escaping; production build and focused tests. | Manual browser/device/accessibility walkthrough and full P0–P8 scenario reconciliation. Browser access host was unavailable during this checkpoint. |

Staff-entered commercial values and the remaining policy decisions in section 8 must be supplied before calling those flows final. The sample ad placement rules use the approved draft suggestions; no real payment or advertising delivery is implied.

The smallest complete change in each phase should reach its current caller and fixture: route/nav → page control → admin store transition → linked queue/detail/report → audit → scenario check. When a rule is shared by several actions, put it in one small rule function and test that rule once. Preserve current validation/error handling when moving code. Update `types.ts` and `seedData.ts` together; provide a safe reset or version migration for old `hh24_admin_state_v1` localStorage so existing demos do not crash.

The largest review risks are falsely presenting demo money/safety actions as real, showing clinical data to the wrong sample role, approving expired people/vehicles, and contradicting the local User/Partner/Rider journeys. Demo labels, linked-state checks, and the walkthroughs above are release gates for the UI plan.


