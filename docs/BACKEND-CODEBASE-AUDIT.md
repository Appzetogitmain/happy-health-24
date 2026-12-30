# Backend codebase audit

Reviewed: 30 December 2026. Scope: the current working tree, including pre-existing staged changes.

Read alongside [the phased development plan](BACKEND-DEVELOPMENT-PLAN.md). This is a development analysis, not a production security certification or a verification of the original contracts.

## 1. User direction and evidence boundaries

The user confirmed an **initial release** and asked for a development plan without capacity, staffing, budget, or schedule assumptions. External services are to be implemented separately **after the initial backend releases**. The plan therefore prioritizes the four services identified throughout the repository: Doctors, Retail Pharmacy, Laboratory, and Ambulance. It separates core backend implementation from subsequent external integrations and from remaining categories.

The original SOW PDFs are outside this checkout and were not supplied. References to their contents below are references to the repository's summaries, not independently verified contractual requirements. Draft business plans, sample prices, UI test expectations, and sample clinical rules are not approvals for production policies.

Analysis covered the backend source, manifests and configuration, frontend routes and API client, admin entities and state transitions, all three mobile applications' route/feature surfaces, stores, category registries, workflow rules, shared mobile code, translations, tests, and project documents. Large visual components were inspected for business handlers and dependencies; this was not a pixel-by-pixel UI or binary-asset audit. No live database or external account was accessed.

## 2. What actually exists

| Area | Current implementation | Backend implication |
| --- | --- | --- |
| Backend | Nine TypeScript source files; Express 5, Mongoose, Zod, CORS, Helmet, logging, environment validation, graceful shutdown | A useful foundation, with essentially all business modules still to build |
| Persistent server model | `PlatformSetting`, with a unique `key` and mixed `value` | No patient, provider, booking, payment, job, or health-record database model exists |
| Server routes | Root discovery response; `GET /api/v1/health`, `GET /api/v1/health/ready`, `GET /api/v1/platform/config` | These are the only implemented HTTP routes; preserve their callers |
| User application | Broad patient and family journeys; nine booking kinds; catalogues and service configurations; AsyncStorage-backed state | A large product reference, but no business API integration |
| Partner application | Seventeen category definitions, category onboarding, multi-service workspaces, branches, schedule, fleet, staff, reviews, insights, promotions, wallet | More complete UI coverage than the older README suggests; business changes remain local |
| Rider application | Eleven job types, nine role identifiers, step-based work, cash rules, partner-issued login UI | One prospective login API call; remaining operations use local jobs and proofs |
| Web portals | `/user`, `/partner`, `/rider` display descriptive shell pages | Actual responsive portal journeys still need implementation alongside backend integration |
| Admin | Seven staff roles, broad operational pages, 38 record-detail routes, local audit and finance demonstrations | Substantial UI to connect, not a production authorization or operations system |
| Shared code | Theme, components, images, i18n; `packages/mobile-core` for local persistence and simple rules | No implemented shared contracts or API-client package |
| Languages | English, Hindi, Gujarati resources; 23 selectable languages with English fallback | Server-managed content and reviewed translations remain separate work |
| Build organization | Separate package manifests and lockfiles | The root npm-workspace structure in `FOLDER-STRUCTURE.md` is a proposal, not current reality |
| Infrastructure | No application CI/deployment/container definition found in the inspected application tree | Repeatable test environments, migrations, deployment and recovery need explicit work |

The root README's description of the entire frontend as a shell understates the admin implementation. `apps/README.md` also lists some partner features as unbuilt even though schedule, branches, fleet, reviews and related screens now exist. Use source code to assess implementation status; retain the documents for intended behavior and unresolved decisions.

### Backend foundation worth retaining

- `backend/src/app.ts`: application factory, middleware order, versioned route registration.
- `backend/src/entry/http.ts`: HTTP lifecycle, production database startup failure, shutdown handling.
- `backend/src/config/env.ts`: Zod environment parsing and explicit production database/CORS settings.
- `backend/src/config/db.ts`: centralized connection state and lifecycle.
- `backend/src/middleware/validate.ts`: request-boundary validation; parsed query/params live in `res.locals.validated`.
- `backend/src/middleware/errorHandler.ts`: shared error path, with production suppression of unknown error messages.
- `backend/src/modules/platform/*`: existing feature configuration surface.
- `backend/src/modules/system/health.routes.ts`: separate liveness-style response and database readiness.

Do not replace this with a new framework or move the whole repository to implement business endpoints.

## 3. Findings that must influence the plan

Priority describes what must be addressed before real users/data are admitted. Many findings are deliberate demo shortcuts; they are still production integration blockers.

| ID | Finding and source | Required development consequence |
| --- | --- | --- |
| A01 | `backend/.env.example` is tracked and contains a credential-bearing remote MongoDB URI | Treat the credential as exposed; owner rotates/revokes it, replace the example with a placeholder, review access and repository history. The credential was not used or reproduced in these documents |
| A02 | `.gitignore` ignores `.env.*.local` but does not generally exclude `.env` and other secret environment files | Add explicit secret-file exclusions with a safe example exception; add secret scanning. Ignoring a file does not remove prior commits |
| A03 | Frontend dev/build and all mobile start scripts invoke `node init`; the referenced files are absent and `.gitignore` calls them suspicious | Resolve the scripts from trusted project intent before claiming reproducible builds. No `init` script was executed during this review |
| A04 | `apps/rider/src/lib/auth.ts:339` attempts a login endpoint that the backend does not implement, then falls through to local demo behavior on network errors and several non-401 responses | Production must fail closed and never substitute a local identity after an API failure |
| A05 | The rider fallback creates an active demo identity for unknown nonempty credentials; known mock credentials are not checked against `secret` in the fallback | Replace the entire authentication shortcut, not just the displayed password rule; update the test explicitly expecting dummy credentials |
| A06 | Successful rider API login without returned jobs substitutes local sample jobs; `applyAuthenticatedSession` manufactures document records valid through 2030 | Fetch actual jobs separately and represent unknown compliance as unknown, never verified |
| A07 | `frontend/src/admin/store/adminStore.tsx` authenticates by matching an active email in browser state; role/auth state is editable localStorage | Implement server sessions, action-level authorization, staff lifecycle and secure administration before exposing admin APIs |
| A08 | `apps/partner/src/features/staff/screens.tsx` stores and reveals `loginPassword`; the shared store persists whole objects in AsyncStorage | Replace retrievable staff passwords with invitation/reset workflows, established password hashing, and separate credential storage |
| A09 | `apps/user/src/store/session.tsx` and `demo.tsx` persist personal/health state and locker PIN in ordinary AsyncStorage | Define protected local storage, server ownership, logout/cache clearing, and clinical access controls |
| A10 | `apps/partner/src/lib/store.ts:211` opens service workspaces with `approved: true`; `PHOTOS_REQUIRED` is false | Category selection cannot approve a provider. Submission, review, expiry and operational availability need distinct server fields |
| A11 | Login policy conflicts: project docs say six-digit login, partner `OtpStep.tsx` uses the four-digit demo code, rider now uses issued credentials, user email screen uses a password while web scope mentions email OTP | Resolve the identity-method contract; keep service handshakes separate from login. External delivery is postponed, not simulated in production |
| A12 | Client bookings use incompatible statuses and `step` numbers; names and free-text labels act as links | Introduce canonical IDs and service state machines with server-enforced transitions and explicit client mappings |
| A13 | Partner order flow ends at pharmacy pickup; partner trip flow ends after patient boarding (`engines/flow.ts`) | Completing partner work must not complete delivery/trip or make the full booking payable prematurely |
| A14 | User cancellation refunds eligible confirmed bookings without a time cutoff; admin demo uses a two-hour cutoff and frozen time (`demoRules.ts`) | One versioned cancellation policy, shared quote/execute APIs, authoritative timestamps, and separate refund processing |
| A15 | Partner COD check tests current held cash; rider/admin include the proposed collection amount; sample limits include 2,500 and 5,000 rupees | One atomic cash-exposure rule including assigned outstanding collections; policy value remains undecided |
| A16 | Money is mostly rupee numbers across apps; partner `settle` computes in paise internally but returns rupees with fixed rates | API/persistence use explicit minor units; approved versioned tax/fee rules replace all hardcoded financial policy |
| A17 | Demo handshakes send expected codes to the same UI checking them; proofs use display titles as keys | Server-issued stage IDs and restricted challenge access; server validation; separate offline evidence review design |
| A18 | `eligibleRiders` and deletion helpers in admin join by provider/patient names and phone; family identity in `usePeople` uses nicknames | Stable references are mandatory before cross-account isolation, reassignment, privacy requests, or record sharing |
| A19 | Partner registry has seventeen categories; admin `PartnerCategory` has seven and uses `therapy` where partner uses `therapies`; `other` is mapped to Directory in partner registry | Publish one canonical category/engine mapping. Do not infer a complete dynamic workflow engine from present UI configuration |
| A20 | Health documents are local file URIs or strings; signed reports/prescriptions and PDF downloads are predominantly demo behavior | Implement private attachment metadata, authorization, provenance, scan/review state and record versions; external storage/signing later |
| A21 | Admin refund/settlement/dispute actions mutate independent arrays; audit append is often a separate state update | Domain changes, financial postings and audit/outbox events need one consistent transaction boundary |
| A22 | `buildInsightsSnapshot` uses sample time series and some fabricated proportions; admin fixtures use a fixed December 2026 clock | Derive production reporting from persisted events and journal entries; expose reporting freshness and definitions |
| A23 | User `serviceBill`, `premium`, donor eligibility, vaccination and oxygen guidance include policy/clinical constants | Do not promote them as medically or legally validated rules. Assign qualified owners and version approved content |
| A24 | `frontend/src/lib/api.ts` is only wired to health/config; its final `...init` can replace the merged headers and it always parses a JSON success body | Evolve the small client for validated contracts, auth, timeouts/errors, and empty responses without silently breaking existing calls |
| A25 | App navigation transports `NewBooking`, trip details and document/person labels | Change route parameters toward IDs or non-sensitive drafts; avoid storing clinical payloads in navigable URLs or logs |
| A26 | Documents mention JWT, Redis, Socket.IO, Razorpay and Firebase, but these are not installed backend business integrations | Treat them as intended future components, not completed or selected external services |
| A27 | `HEALTH_DATA_ENCRYPTION_KEY` and `JWT_SECRET` are optional today because the corresponding modules do not exist | Make required security configuration fail startup when those modules are enabled; never share signing and health-data keys |
| A28 | No business API tests, transactional fixtures, contract tests, concurrency checks or multi-client end-to-end test suite exists | Existing demo tests are reusable scenario specifications, not evidence of backend correctness |

### Additional concrete workflow mismatches

- Pharmacy pickup roles differ: the partner flow describes a pickup code from the rider; the rider flow describes a code from the pharmacy. Each handover must specify issuer, holder, verifier and permitted overrides.
- Rider lab fixtures can have COD amounts, but `lab-collection.ts` has no cash step. Collection and cash responsibility need a single server workflow.
- Partner `Work` has `video`, `clinic`, `home`, `order`, `lab`, `trip`; user consultation modes also include `audio` and `chat`. Mode support must be reconciled explicitly.
- Partner `listingHidden` and richer compliance logic are not identical eligibility policies. A pending/rejected upload must not become approved because a UI date check passed.
- Branch records and active branch selection exist, but category workspaces are not a complete branch-isolation model. Bookings/staff need explicit branch references.
- Admin account deletion removes or obscures name-matched local objects. That cannot safely decide ownership of an adult family member's health records.
- `advanceService` automatically returns the full rental deposit at final completion. A real return/inspection/settlement flow must be decided first.
- User booking `freshen` moves old open sample bookings to today. No equivalent automatic rescheduling belongs in production.
- Partner and rider sample earning displays do not settle whether riders are paid by the partner or the platform. These are distinct obligations, not two copies of the same wallet.

## 4. Source-to-domain inventory

### Patient and common platform journeys

| Source | Backend domains and data | Important behavior to replace |
| --- | --- | --- |
| `apps/user/src/screens/Login.tsx`, `Otp.tsx`, `EmailLogin.tsx`, `Consent.tsx`, `ProfileSetup.tsx`, `QuickUnlock.tsx`; `store/session.tsx` | Identity, contact verification, sessions, patient profile, consent receipts, device preferences | Local `verified`, arbitrary codes/passwords, unversioned server consent enforcement |
| `Home.tsx`, `HomeArea.tsx`; `data/home.ts`, `specialities.ts` | Service discovery, location/address selection, search, banners, camps, concierge | Local search and catalogue, sample camp registration, simulated voice capture/cart |
| `components/Beneficiary.tsx`, `store/demo.tsx`, `FamilyArea.tsx` | Self/family/other patient identity, invitations, delegation, guardianship, SOS contacts | Name-based selection, implicit family permission and sample acknowledgements |
| `LockerArea.tsx`, `HealthExtras.tsx`; `data/vaccines.ts` | Private health records, attachments, access grants, revocation, access history, vaccination entries | Local PIN gate, local file URI, label-based sharing, sample ABHA |
| `BookingArea.tsx`, `AccountArea.tsx` | Booking history, invoices, reschedule/cancellation, refunds, disputes, alerts, legal versions, deletion | Client-calculated refund, direct mutation, sample invoices/support |
| `components/Upload.tsx`, `utils/photo.ts`, `utils/permissions.ts` | Upload intents and file lifecycle; client permission status | Device permissions are not server authorization; choosing a file is not uploading it |

### Four initial service journeys

| Service | User sources | Partner/rider sources | Backend-owned completion |
| --- | --- | --- | --- |
| Doctors | `DoctorArea.tsx`, `data/catalog.ts`, `data/specialities.ts` | Partner bookings/schedule/catalog; `doctor-visit.ts` | Approved consultation completion and clinical output rules; arrival alone is insufficient |
| Pharmacy | `MedicineArea.tsx`, cart/Rx/generic helpers in `store/demo.tsx` | Partner Rx/quote/packing/assign controls; `pharmacy-delivery.ts` | Delivery or approved pickup completion, cash/payment evidence and exceptions |
| Laboratory | `LabArea.tsx`, `data/labtests.ts` | Partner slots, sample receipt/report upload; `lab-collection.ts` | Sample chain of custody and approved report publication; field collection is a separate milestone |
| Ambulance | `AmbulanceBook.tsx`, `AmbulanceArea.tsx`, fare fixtures | Partner fleet/rate cards/trips; `ambulance-trip.ts` | Drop-off plus fare/payment state handled separately; boarding is not trip completion |

### Provider and workforce journeys

| Source | Backend responsibility |
| --- | --- |
| `apps/partner/src/categories/registry.ts` | Category identifiers and catalogue metadata; seed only reviewed master data, not sample providers |
| `config/serviceOnboardingConfig.ts`, `lib/onboardingValidators.ts`, `features/onboarding/screens.tsx` | Typed category submissions, conditional required documents, factual external-check results, reviewer decisions |
| `features/compliance/*`, `lib/store.ts`, `packages/mobile-core/rules.ts` | Shared eligibility service, document versions, expiry reminders, suspension reasons, renewal workflow |
| `features/branches`, `features/staff`, `components/OwnerOnly.tsx` | Organization/branch membership, invitations, assignment scopes and action permissions |
| `features/catalog`, `features/schedule`, `features/fleet` | Provider offerings, effective prices, capacity, leave, vehicles and driver assignments |
| `features/wallet`, `engines/money.ts` | Journal-backed balances, settlement batches, disputes/holds, COD receivables, invoices |
| `features/reviews/logic.ts`, `features/reviews/screens.tsx`, `features/support` | Verified-booking reviews, replies/moderation, evidence and support threads |
| `features/promotions`, `features/insights/data.ts` | Later paid placement lifecycle and attributed analytics; current charts are not an accounting data source |
| `apps/rider/src/job-types/*`, `features/jobs/*`, `steps/index.tsx` | Authorized job offers, acceptance, assignment version, typed evidence, handshakes, step transitions |
| `apps/rider/src/features/cash/*`, `features/duty/*`, `features/settings/*` | Duty/presence, active-job constraints, COD custody/receipts, earnings, vehicle selection, notifications |
| `apps/rider/src/lib/auth.ts`, `lib/store.ts` | Real session and partner linkage, revocation, job fetching and no production fallback |

### Admin scope that must reach real APIs

| Existing page group | Core server work | Later/conditional work |
| --- | --- | --- |
| Login, staff, audit | Real staff identity, action permissions, revocation, immutable actor/entity references | Enterprise SSO only if requested later |
| Dashboard | Operational counts, attention queues, date/region filters, drill-down IDs | Advanced analytics at demonstrated need |
| Verification and people directories | Queue, per-document review, suspension, organization/branch/rider/vehicle/patient detail | Category-specific checks when categories activate |
| Bookings and live trips | Histories, assignment, cancellation, shared evidence, permission-filtered detail | All later service overlays |
| Concierge and escalations | Attachments, staff ownership, customer approval, incident acknowledgements and resolution | External calling/push after initial releases |
| Finance | Policy versions, journal/settlement/refund/COD queues, invoice references, reconciliation | Gateway execution and statutory document delivery after integrations |
| Disputes and support | Threads, evidence, hold/release/refund requests, review moderation, deletion cases | Service-specific exception policies as approved |
| Catalog | Four-service masters, offerings, region availability, quick actions | Constrained category builder and later engines |
| Content | Legal versions, translation review, templates, platform banners, camps | Paid ad slots and attribution |
| Settings and reports | Versioned settings, filtered/paginated queries, authorized exports and export history | Membership/rider-pool economics when confirmed |
| Directories, blood and resale | Contracts can be planned now | Full implementation in later category phases |

Admin section guards are only navigation convenience. A role that can open a directory must not automatically gain access to bank details, clinical files, credential actions, or payout mutation.

### Complete category coverage, including later work

| Partner category | Existing corresponding product surface | Intended backend treatment |
| --- | --- | --- |
| `doctor` | User doctor journeys; partner modes/schedules; home-visit rider | Initial appointments/consultations |
| `pharmacy` | Cart, Rx, quotes, delivery | Initial orders + pharmacy quotes |
| `laboratory` | Tests/packages, home/centre collection, report | Initial capacity + sample/report lifecycle |
| `ambulance` | Immediate/scheduled road trips, fleet | Initial dispatch/trips; air enquiry is separate |
| `wholesale_pharmacy` | User warehouse option | Later warehouse/inventory/fulfillment; logistics integration separate |
| `radiology` | Partner registration exists; user route mapping unresolved | Later appointment/report extension after user-scope decision |
| `blood_bank` | Bank inventory, request, donor search/chat | Later request/inventory/moderation; not ordinary retail checkout |
| `ivf` | Generic service flow | Later appointment/case/consent extension |
| `oxygen` | Purchase/rent/refill options and delivery jobs | Later asset rental/refill/deposit workflow |
| `nursing` | Shift care and medical-task selections | Later roster, recurring shifts, care evidence |
| `rehab` | Repeated therapy sessions | Later package/session scheduling and consumption |
| `hospital` | Hospital and PM-JAY directories | Later verified directory/imports; booking semantics if approved |
| `mediclaim` | New/renew/port requests, quotations, policy files | Later authorized enquiry/quote workflow; real issuance only through approved integration |
| `equipment` | Purchase/rent, installation, buyback/resale | Later orders/assets/inspection/deposits and resale |
| `hearse` | User hearse mode; rider hearse jobs | Separate later trip category, language/naming decision retained |
| `therapies` | Alternative therapy and gym packages | Later appointments/shifts/entitlements according to service |
| `other` | Optician, orthotics, sleep study, hearing aid, dialysis, home ICU | Map each service to supported engines; do not implement these as one unstructured Directory record |

The eleven rider job types are pharmacy delivery, lab collection, oxygen delivery, doctor visit, nursing care, rehabilitation, equipment delivery, ambulance trip, hearse van, holistic therapy, and other doorstep service. Keep job type separate from rider role: a therapist can have more than one supported type, while assignments still require explicit skills and permissions.

## 5. Verification performed

No application code was edited for this analysis. The backend test command emitted ignored compiled output. Existing staged work was left untouched.

| Check | Result |
| --- | --- |
| `backend`: `npm.cmd test` | Build succeeded; 2 configuration tests passed |
| `frontend`: `node node_modules/typescript/bin/tsc --noEmit -p tsconfig.app.json` | Passed |
| User, Partner, Rider: direct local TypeScript `--noEmit` | All three passed |
| `frontend`: direct Node test runner for `demoRules.test.mjs`, `csv.test.mjs`, `directoryCsv.test.mjs` | 10 tests passed |
| Partner: direct local Jest `--runInBand --silent` | 5 suites, 28 tests passed |
| Rider: direct local Jest `--runInBand --silent` | 1 suite, 5 tests passed |
| User: direct local Jest `--runInBand --silent` | 7 suites passed, 2 failed; 83 tests passed, 3 failed |

The three User failures are:

1. `__tests__/sow.test.tsx`: the expected large-text/high-contrast Home action is absent from the rendered screen.
2. `__tests__/sow.test.tsx`: the expected `For Myself` family-switcher row is absent from the rendered Home screen.
3. `__tests__/manifest.test.js`: it expects `VIBRATE`, while the manifest contains `android.permission.VIBRATE`. Confirm permission normalization and test intent; this result alone does not prove the permission is missing on-device.

An initial admin-test attempt through the installed `tsx` loader failed in `os.userInfo` with `uv_os_get_passwd`/`ENOMEM`. Running the same tests directly with available Node v24.21.0 succeeded. This was a local runner problem, not a failing admin rule.

Full frontend production build was not invoked because its script invokes the absent `init` file. Native builds, device behavior, browser walkthroughs, lint, dependency vulnerability/provenance review, live MongoDB transactions, provider APIs, load tests and restore drills were not performed. Tests that deliberately assert demo access must change during integration even though they pass today.

## 6. Scope of future implementation changes

Each backend feature must reach all of the following where applicable:

1. Server request/response schemas and errors; model/index/migration; business rule and authorization; API route; background event and audit.
2. Shared contract exports and typed client methods; web/native authentication and cache behavior.
3. User screen caller and route parameters; partner workflow; rider step; relevant admin queue/detail/report.
4. Existing fixtures, local reducers and demo controls; remove them from production paths while keeping isolated tests usable.
5. Tests for the rule, database concurrency and authorization, client mapping, and one full multi-actor journey.
6. Environment example, feature capability, deployment/rollback note and operator recovery instructions.

The main risks are premature completion/payout, cross-family or cross-partner data access, duplicate money movements, fake authentication after outages, and emergency status that claims delivery without acknowledgement. The phased plan addresses these at their shared server owner rather than patching each screen independently.
