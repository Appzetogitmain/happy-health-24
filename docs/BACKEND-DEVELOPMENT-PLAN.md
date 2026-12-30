# Complete backend development plan

Prepared: 30 December 2026. Status: implementation proposal based on the current codebase and the user's direction in this conversation.

The initial backend releases cover **Doctors, Retail Pharmacy, Laboratory, and Ambulance**, with the common patient, partner, rider, and admin capabilities required to operate those services. **External services will be integrated separately after the initial backend releases**, as requested. Remaining healthcare categories follow in an extension track.

This plan contains no assumed delivery dates, staffing levels, launch location, traffic figures, hosting budget, tax rates, commission percentages, or vendor commitments. Phase order describes engineering dependencies, not calendar estimates. Unanswered policy choices remain explicit release gates.

The evidence behind this plan, current implementation gaps, source-file map and actual test results are in [BACKEND-CODEBASE-AUDIT.md](BACKEND-CODEBASE-AUDIT.md). Original SOW documents were unavailable; the plan covers the checked-in code and documented scope, subject to reconciliation with those contracts.

## 1. Delivery structure

### Three distinct outcomes

| Track | Deliverable | What it establishes |
| --- | --- | --- |
| Core backend, C0-C10 | Server-owned business data, authorization, state transitions, finance records, authenticated internal realtime, all four service workflows, connected app/admin journeys in an isolated development environment | The backend works consistently across clients under repeatable test scenarios |
| External integrations, I1-I5 | Actual OTP/message delivery, file storage and verification providers, payments/settlements, maps/GPS/calls, production infrastructure and operational validation | The four-service product can be assessed for real-world launch |
| Full-scope extensions, F1-F6 | Remaining engines/categories, commercial features, optional specialized integrations, and full-scope acceptance | The rest of the product is implemented without rewriting the four-service core |

**Core completion is not a claim that real money moved, an SMS was delivered, a licence was externally verified, a video consultation occurred, or an emergency contact received an alert.** Those are separately observable outcomes in the integration track.

### Initial backend release checkpoints

| Checkpoint | Included phases | Concrete demonstration |
| --- | --- | --- |
| Core release A | C0-C4 | Authorized test identities; patient/family consent; provider/branch/staff onboarding; document review; four-service discovery persisted on the server |
| Core release B | C5-C6 | Server-priced booking and capacity reservation; payment/refund/ledger state machines exercised with test fixtures; no duplicate financial effects |
| Core release C | C7-C8 | Doctor, pharmacy, lab and ambulance workflows across multiple authenticated clients, including jobs, handshakes, failure handling and internal updates |
| Core release D | C9-C10 | Admin operations, disputes, content, reports, privacy requests, cross-app regression and a documented integration handoff |
| Integrated initial product | I1-I5 after the core releases | Provider-backed end-to-end flows and release-readiness evidence |

Use test doubles only at the external boundary. Real domain validation, authorization, persistence and transaction logic must run in core acceptance tests. A test fixture must not mark production records paid, approved or notified.

### Dependency map

```mermaid
flowchart TD
    C0[C0 Baseline and decisions] --> C1[C1 Contracts and runtime]
    C1 --> C2[C2 Identity and permissions]
    C2 --> C3[C3 Patients and records]
    C2 --> C4[C4 Providers and catalog]
    C3 --> C5[C5 Booking and pricing]
    C4 --> C5
    C5 --> C6[C6 Financial domain]
    C5 --> C7[C7 Jobs and realtime]
    C6 --> C8[C8 Four service workflows]
    C7 --> C8
    C8 --> C9[C9 Operations and reporting]
    C9 --> C10[C10 Core acceptance]
    C10 --> I[Integration track I1-I4]
    I --> I5[I5 Initial production gate]
    I5 --> F[Extension track F1-F6]
```

C3 and C4 are independently implementable once their common identity contract exists. Their order does not require separate teams. Admin capabilities are delivered alongside their owning domain in every phase; C9 completes the operational surfaces rather than postponing all admin work.

## 2. Architecture to preserve and extend

### Modular monolith with explicit domain ownership

Retain Node.js, TypeScript, Express, Mongoose, MongoDB, Zod and the current `backend/src/modules` organization. This follows the existing backend and project decision log. Keep HTTP routes thin; enforce permission, state, money and persistence rules in the owning module.

The initial API and background worker can use the same codebase and deployment artifact with separate entry points. Run jobs outside the HTTP request lifecycle when they must survive a process restart. Add a separate realtime process only when deployment measurements justify independent scaling; a socket transport can initially attach to the existing HTTP server.

```text
backend/src/
  app.ts
  entry/
    http.ts                  existing HTTP lifecycle
    worker.ts                add with the first durable background task
  config/
  middleware/
  modules/
    system/                  existing health/readiness
    platform/                safe public capabilities; private versioned settings
    identity/                principals, credentials, sessions, authorization
    patients/                profiles, addresses, family/delegation, consent
    providers/               organizations, branches, staff, offerings
    verification/            submissions, checks, reviews, expiry
    catalog/                 categories, specialties, tests, medicines
    bookings/                common booking envelope and history
    appointments/            availability, reservations, consult lifecycle
    orders/                  pharmacy order and fulfillment lifecycle
    quotes/                  bounded pharmacy quotation workflow
    trips/                   ambulance request, dispatch and trip lifecycle
    jobs/                    workforce assignment and execution
    handshakes/              stage verification and evidence decisions
    payments/                attempts, external references, refunds
    ledger/                  journal, receivables, holds, settlements
    records/                 clinical documents and access grants
    notifications/           inbox and delivery attempts
    support/                 cases, disputes, incidents, concierge
```

This is a destination map, not an instruction to create empty folders now. Add each module with its first tested business flow. Reporting, content, uploads, audit or scheduling may begin beside their first owning module and become shared modules only when there is a second concrete caller. Do not create a generic repository layer over Mongoose or one service class per trivial route.

### Storage and process responsibilities

| Component | Responsibility | Initial development approach | Production decision |
| --- | --- | --- | --- |
| MongoDB | Durable domain records, history, sessions as selected, financial journal, outbox/inbox | Isolated replica-set test environment; do not use the exposed example URI | Managed/self-managed topology, region and backups decided before I5 |
| HTTP API | Validated commands and queries | Stateless application instances; request context contains authenticated actor | Load balancing, TLS and resource limits at I5 |
| Background worker | Expiry, reservations, retries, notifications, reports and reconciliation | Durable task records, bounded claims/retries, deterministic test clock | Adopt a proven queue implementation when needed; select its operational store explicitly |
| Realtime transport | Notify authorized clients of committed changes; current location stream | Authenticated local Socket.IO implementation when C7 needs it | Multi-instance adapter and network setup at I4/I5 |
| Private file storage | Prescription, report, KYC and evidence bytes | Test-only fixtures/local private storage; metadata and grants use real domain logic | Private bucket, encryption/key service, scanning and lifecycle at I2 |
| Redis, if selected | Distributed throttling, cache, presence and realtime fan-out | Do not make it the source of financial or booking truth | Add when shared state across instances requires it; isolate durable work from disposable cache |
| External adapters | SMS, payment, verification, calls, maps, storage | Narrow contracts at actual call sites; deterministic fixtures only in test/development composition | Provider selection and credentials belong to I1-I4 |

MongoDB standalone deployments do not support the transaction design required here. Use a replica-set environment for transaction tests and production; keep multi-document transactions small and use single-document atomic updates where sufficient. See [MongoDB transaction production considerations](https://www.mongodb.com/docs/manual/core/transactions-production-consideration/) and [transaction guidance](https://www.mongodb.com/docs/manual/core/transactions/).

### Shared contracts without a repository-wide rewrite

Introduce `packages/contracts` for API Zod schemas, inferred DTO types, status/event names and safe category capabilities when C1 creates the first shared endpoint. Introduce `packages/api-client` when the first two clients share requests. Keep native secure storage and browser cookies in their own platform code; the common client accepts the appropriate transport/session behavior.

Resolve TypeScript build boundaries deliberately: the backend currently has `rootDir: src` and NodeNext imports, while the apps use Metro aliases and the web uses Vite. Prefer an explicit buildable package boundary and real exports over importing arbitrary source outside the backend root. Verify backend compilation, Metro, Jest and Vite consumers together. A root workspace migration is optional follow-up work, not a prerequisite.

Share contracts and pure formatting/validation that is truly common. Do not share React-dependent mobile stores with the server, expose Mongoose documents as API types, or trust client-side validation to authorize a command.

## 3. Canonical data model and invariants

### Core entities

Names below are proposed entity responsibilities, not mandatory collection names. Embed bounded value objects; use separate records for independently queried, growing histories and many-to-many relationships.

| Domain | Entities and essential fields | Ownership/invariants |
| --- | --- | --- |
| Identity | Principal/account, login identity, credential, session, device, staff membership | Actor ID comes from the session; membership is checked against the current server state |
| Patients | Patient profile, address, family invitation, relationship/delegation, guardian authority, consent receipt | Account holder, payer and patient can be different; family membership alone does not grant clinical access |
| Providers | Organization, owner/staff membership, branch, service enrollment, practitioner profile, bank-detail version | One organization can have several categories and branches; branch scope is explicit |
| Verification | Document submission/version, required-document rule version, verification attempt, reviewer decision | Upload, format validity, external verification and final approval are different states |
| Catalog | Category/version, specialty, medicine/test master, package, provider offering/version, service area | Master data is distinct from a provider's price, stock and availability |
| Booking | Internal ID, display reference, booker/patient/provider/branch IDs, category/version, service type, schedule, quoted amounts/policy versions, status/version | Server creates authoritative references and snapshots; client supplies intent, not totals or settlement outcomes |
| Service detail | Appointment, pharmacy order, quote request/quote revision, lab order/sample/report, ambulance trip | Each service owns its detailed lifecycle; common booking status is a projection of domain events |
| Capacity | Resource schedule, exception/leave, slot capacity, temporary reservation/expiry | Same practitioner/vehicle/asset cannot be double-booked across branches or modes |
| Workforce | Rider/worker, membership/skills, duty session, vehicle assignment, offer, job, step evidence | Partner scope and skill/compliance eligibility checked again at acceptance and reassignment |
| Handshakes | Challenge ID, booking/job/stage, permitted roles, expiry, attempts, consumption/result | Completion is specific to one assignment and stage; no generic client-controlled `verified` flag |
| Payments | Payment intent/attempt, provider reference, capture/collection, refund request/attempt, external inbox event | Payment state is separate from booking state; one verified result cannot fund two effects |
| Ledger | Journal transaction, postings, account, financial obligation, hold, transfer/settlement attempt, reconciliation exception | Append-only balanced postings in minor units; balances are derived, not editable inputs |
| Records | Record/version, file reference, patient/author, clinical provenance, grant, access event | Read permission is checked per patient, purpose, record and time; revision history is preserved |
| Operations | Support thread, dispute, incident/SOS, concierge request/cart approval, moderation/deletion case | Every privileged action has an actor, reason, target ID and timestamp |
| Content | Legal version, translation review, template, banner, camp/registration, platform setting version | Publication is distinct from editing; clinical/legal text requires appropriate review |
| Reliability | Domain event, outbox delivery, webhook inbox, idempotency record, scheduled task, export job | Retryable side effects do not create duplicate business actions |

### Identity, representation and historical truth

1. Use stable internal identifiers and separate human-friendly references. Keep MongoDB's normal identifier form unless a concrete cross-system requirement calls for another one; serialize IDs consistently as strings in contracts.
2. Replace `patientName`, `providerName`, `assignedStaff` and family nickname joins with IDs. Names remain display snapshots, not relationships.
3. Store monetary amounts in integer minor units with an explicit currency. Validate nonnegative/negative semantics by field and safe integer bounds. Never infer paise versus rupees from a generic `amount` property.
4. Store instants in UTC and the relevant service time zone separately. A date of birth, licence expiry date and recurring local working day are date-only concepts, not arbitrary midnight instants.
5. Keep immutable price, tax, fee, consent and configuration references on each accepted booking. Changing today's catalogue must not alter yesterday's invoice.
6. A multi-service partner's approval is scoped to the required organization, branch, category, practitioner, worker and vehicle. Separate manual suspension from document eligibility and online availability.
7. No production state reuses seeded mock IDs, static codes, fabricated UTRs, sample bank verification results or generated historical earnings.

### Orthogonal state machines

These are proposed technical state families; final transition names are defined in C1/C5 and service phases. Do not create one giant enum that mixes all concerns.

| State family | Typical progression | Independent concern |
| --- | --- | --- |
| Booking | draft/awaiting requirements → confirmed → in progress → completed, or cancellation path | Whether the customer service obligation is fulfilled |
| Payment | unpaid/pending → authorized/captured or cash collected → partially/fully refunded; failed/unknown paths | Actual payment evidence, not a UI success screen |
| Partner fulfillment | offered → accepted → ready/assigned → local handover performed | Partner's current task can end before the whole booking |
| Rider job | offered → accepted → active stages → completed; rejected/expired/reassigned | Worker execution and evidence |
| Clinical artifact | draft → reviewed/signed as required → published → corrected/superseded | A draft must not be a published prescription/report |
| Settlement | not eligible → eligible → held or scheduled → submitted → settled/failed/reversed | Eligibility and provider confirmation are different |
| Attachment | upload pending → uploaded → scan/review pending → available/rejected → expired/deleted | Uploaded bytes are not automatically safe/readable |

Every transition must specify actor, allowed prior state/version, prerequisites, immutable evidence, transaction effects, audit event and emitted event. Duplicate commands return the prior result or a clear conflict; arbitrary `PATCH {status: ...}` endpoints are inappropriate for workflow changes.

### Transactions, concurrency and idempotency

| Operation | Required consistency |
| --- | --- |
| Accept a slot or capacity window | Atomic reservation/capacity claim; booking creation and expiry rules agree; two concurrent requests cannot take the final unit |
| Accept one pharmacy quote | Compare quote/request versions and expiry; one winner; release/reject alternatives consistently |
| Accept ambulance dispatch | Compare-and-set on dispatch round/offer and vehicle/job assignment; losing contenders receive conflict |
| Consume a handshake | Challenge and stage match current assignment; one consumption; stage event and resulting domain change commit together |
| Collect COD | Record the collection once; update custody and exposure transactionally; reject duplicate/reassigned job claims |
| Process payment evidence | Durable inbox uniqueness plus unique business effect; captured funds and journal postings recorded atomically |
| Open dispute or authorize payout | Both coordinate through the same obligation/hold state; a payout cannot race past a newly committed hold |
| Publish report/prescription | Record metadata/version, patient grant policy, fulfillment milestone and outbox event agree |
| Issue refund | Reserve available refundable amount before external execution; concurrent partial refunds cannot exceed eligible captured value |
| Delete/anonymize data | Resumable operation over explicit ownership; legal holds and other family members' records remain accounted for |

For retryable commands, scope the idempotency key by actor/organization, operation and request fingerprint. Persist request status and response/reference. Reusing the key with different input is a conflict. For financial operations, durable business uniqueness must outlive any short-lived HTTP retry cache.

Use conditional updates or a transaction with an explicit contention point. A read followed by an unrelated insert is not a concurrency guard. Overlapping variable-duration appointments may require a resource/day reservation record or bounded occupancy units; a unique start-time index alone does not prevent interval overlap.

Never call an external payment, message or file provider inside a database transaction. Commit the intent and outbox first; perform the external operation with an idempotent worker; persist the result. Handle an unknown timeout by reconciliation, not by assuming the external call failed.

## 4. Core backend phases

### C0 — Establish the baseline and protect development inputs

**Depends on:** nothing. **Output:** safe, reproducible starting point and a decision register.

Work:

1. Preserve existing staged changes and create a backend work branch/checkpoint according to the team's normal workflow.
2. Have the credential owner rotate/revoke the database credential identified in the audit; sanitize the example and review exposure/history. Do not test the old credential against the remote database.
3. Correct secret-file ignore coverage and add a lightweight secret scan to CI. Use separate local/test/staging/production credentials.
4. Resolve the missing `node init` calls from trusted project intent. Do not create an opaque bootstrap script merely to satisfy those commands.
5. Record the three existing User test failures and restore a trustworthy baseline. Confirm whether missing Home controls or outdated test selectors are responsible; normalize permission tests against actual manifest conventions.
6. Turn repository summaries into a requirement matrix: source → domain → app/admin caller → acceptance scenario → phase → unresolved decision.
7. Establish synthetic test identities for every actor and one cross-app fixture for each core service. These fixtures are exclusively non-production.
8. Record exact currently installed/runtime versions and reproducible installation commands. Validate declared/locked dependency alignment before changing dependencies.

**Touches:** `.gitignore`, safe environment examples, affected package scripts, current User tests/screens if baseline fixes are authorized during implementation, test fixtures, backend documentation and CI configuration.

**Checks:** no credentials in committed examples; clean isolated installation/build path; current test results documented; no real services contacted by tests; no unstated rate or scope embedded in seeds.

**Gate:** initial development inputs are safe; unresolved policies have named decision IDs. Implementing this phase is future work—the present task only created this plan/audit.

### C1 — Contracts, runtime conventions and persistence foundation

**Depends on:** C0. **Output:** one stable API vocabulary used by the server and clients.

Work:

1. Preserve the three existing API endpoints and root discovery behavior; extend public config with an allowlisted capability shape rather than returning arbitrary settings.
2. Define ID, date/time, minor-unit money, pagination, error code, validation detail, correlation ID and entity-version conventions.
3. Add shared contracts with explicit package exports and build boundaries. Add contract validation tests on both server requests and representative responses.
4. Add structured, redacted logs and request IDs. Do not log credentials, codes, health payloads, raw webhooks or file-access tokens.
5. Distinguish malformed JSON, validation, authentication, forbidden, missing resource, stale version, rate limit, unavailable dependency and unexpected errors. Avoid returning every input value in validation errors.
6. Add bounded request/query sizes, pagination limits, allowlisted sort/filter fields and endpoint timeouts. Continue using `validate`; define one way handlers read parsed query/params.
7. Set up isolated transaction-capable MongoDB tests, explicit index/migration commands and deterministic test clocks. Migrations are repeatable and recorded, not model-sync surprises on startup.
8. Add the first transactional audit/outbox record with a tested consumer boundary when a real domain mutation requires it. Do not turn all application state into event sourcing.
9. Extend readiness for enabled mandatory dependencies; retain graceful HTTP shutdown and drain background work when workers are introduced.
10. Establish CI for contracts, backend type checking, integration tests and client compilation. Initially use the existing test tooling where it meets the need.

**Data/API:** shared contract primitives; versioned platform configuration; request context; audit/outbox conventions. Existing health/config responses remain compatible or explicitly versioned with both callers updated.

**Client changes:** extend `frontend/src/lib/api.ts`; create the common client only when used by a second application; configure mobile API origins; keep credentials out of public build variables.

**Checks:** request validation/error matrix; public config contains no private settings; transaction rollback; duplicate audit/outbox processing; package imports compile under Node, Vite, Metro and Jest; readiness returns unavailable for mandatory dependency loss.

**Gate:** server/client contracts build together, test database is reproducible, and no production endpoint depends on a demo reducer.

### C2 — Identity, sessions and action-level authorization

**Depends on:** C1. **Output:** a real authorization foundation with external verification delivery deferred.

Work:

1. Model distinct patient, partner, rider and admin account contexts. Resolve whether the same verified contact may belong to several contexts; do not enforce a global unique phone across all actors without that decision.
2. Define a login challenge lifecycle and separate it from four-digit service handshakes. Challenge destination, purpose, lifetime, attempts and resend limits are server-controlled.
3. Implement session creation, renewal, logout, logout-all, expiry and revocation using established authentication libraries. If JWTs are used, bind audience/issuer and validate current membership on sensitive actions.
4. Use established password hashing for staff/rider password accounts if that login method is approved. Invitations and resets establish a new secret; no endpoint returns an existing password.
5. Replace partner owner/manager UI checks with organization/branch-scoped permissions. Replace admin section access with action permissions as well as field-level views.
6. Implement immediate staff/rider deactivation effects: invalidate sessions, remove realtime access and resolve active assignments through an explicit operator flow.
7. Implement browser cookie protections and request-origin/CSRF controls for cookie-authenticated mutations. Use device-protected native token storage; keep refresh/session credentials out of ordinary persisted demo objects.
8. Add enumeration-resistant responses and bounded attempts for login, reset and challenge verification. Shared rate enforcement must work across instances before production.
9. Make production startup reject test authentication composition. In core tests, pre-provisioned verified synthetic identities exercise the same session/permission logic; test delivery captures OTP messages in a test sink.
10. Remove local fallback login, sample-job substitution, manufactured verification documents and persistent password-reveal behavior from production client paths.

**Proposed API groups:** `/auth/challenges`, `/auth/sessions`, session refresh/revoke actions; `/me`; organization memberships/invitations; admin staff/session management. Preserve or deliberately migrate the existing rider caller expecting `/api/v1/rider/auth/login`.

**Client callers:** User Login/Otp/EmailLogin/SessionProvider; Partner auth/config/store/staff; Rider auth/store/layout; AdminLogin/AdminProvider/route guards; browser portals when their forms are built.

**Checks:** wrong/expired/reused challenge; suspended membership; changed role while session exists; one partner requesting another partner's data; caller-supplied actor/role ignored; refresh/logout races; expired device credentials; backend failure never authenticates locally.

**Open decisions:** login methods and code length, contact sharing across account contexts, staff MFA policy, delegated roles. **External gate:** real patient/partner contact verification, password-reset delivery and notification channels arrive in I1.

### C3 — Patients, family authority, consent and private records

**Depends on:** C2. **Output:** server-owned beneficiaries and record access with safe test attachments.

Work:

1. Implement patient profile and address CRUD with server validation and data minimization. Distinguish account contact from patient contact, billing contact and emergency contact.
2. Model Self, Family and Other with stable patient references. An Other booking stores the minimum necessary patient snapshot and authority; it does not silently enroll that person in the booker's family.
3. Implement invite/accept/decline/revoke family relationships and separately scoped permissions for booking, record access, payments and SOS location. Resolve minor/guardian handling before enabling that path.
4. Store versioned consent receipts with document version, purpose, subject, actor and server timestamp. Withdrawal has explicit effects; it is not deleting an unrelated boolean.
5. Implement record metadata and versions for prescriptions, reports, scans and other uploaded files. Record author, patient, originating booking and clinical review state.
6. Implement access grants with explicit recipient, records/scope, purpose, expiration and revocation. Ending a consultation closes visit-scoped grants; test renewal and overlapping grant behavior.
7. Implement a private file lifecycle: upload intent → validated metadata → bytes present → scan/review result → readable attachment. Core uses synthetic file fixtures; production storage/scanning is I2.
8. Implement reasoned privileged access with strict permitted roles and an access event. A text reason alone does not grant an otherwise unauthorized admin access.
9. Implement vaccination entries/reminders as reviewed schedule data plus patient-reported or provider-recorded evidence; do not turn seeded past doses into genuine records.
10. Define deletion/export requests, active-booking handling, legal holds, retention classification and resumable execution. Complete operational review screens in C9.

**Proposed APIs:** `/patients`, patient addresses, family invitations/delegations, consent receipts, `/records`, record grants/access history, upload intents/completion, privacy requests. Private file downloads require current authorization.

**Client callers:** ProfileSetup, Beneficiary, FamilyArea, LockerArea, HealthExtras, BookingArea, AccountArea; Partner/Rider record panels; admin patient/family/record access views.

**Checks:** same-name family members stay separate; one payer cannot see another adult's records without a grant; expired/revoked grants stop new access; invalid upload metadata/ownership rejected; record publication retries create one version; deletion does not remove another patient's data.

**Open decisions:** consent and guardianship policy, clinical access authority, retention periods and permitted KYC fields. **External gate:** encrypted production file storage/key management/scanning and any ABHA link are not claimed in this core phase.

### C4 — Provider organizations, verification, catalogues and availability inputs

**Depends on:** C2; C3 attachment contract. **Output:** verified supply and searchable four-service offerings.

Work:

1. Create provider organization, branches, practitioner profile, category enrollment and staff/rider membership. Support multi-category ownership already represented by the Partner UI.
2. Split common KYC from branch/category/person/vehicle documents. Derive required documents from versioned reviewed rules; client-provided `required` flags cannot weaken them.
3. Implement draft/submitted/under-review/changes-requested/approved/rejected transitions with document-level reason/history. Store external checks as pending/unavailable until evidence exists.
4. Create vehicles and driver/vehicle assignments as actual entities; do not derive vehicle approval from an approved rider or a registration-number string.
5. Implement one eligibility service used by listing, booking, job assignment and dispatch. It combines current approval, relevant licence dates, manual restrictions, service areas, duty and capabilities.
6. Schedule 30/15/7-day expiry reminders based on documented intent; the date boundary and reminders' delivery policy must be finalized. Enforce expiry during commands as well as scheduled sweeps.
7. Preserve active work during ordinary offline/holiday changes; define safety/compliance exception handling separately. Renewing one document cannot erase an unrelated suspension.
8. Create four-service catalogue masters and provider offerings: specialties/modes, medicines/pack/salt/strength/restrictions, tests/packages/preparation, ambulance type/capabilities/rate components.
9. Add offering activation, region/serviceability, stock/capacity inputs and versioned pricing inputs. Use indexed queries with bounded filters and cursor pagination.
10. Add safe staff invitations and onboarding updates; eliminate ordinary storage/retrieval of Aadhaar images and other identity data unless their collection purpose and permitted handling are approved.

**Proposed APIs:** provider onboarding/submission, branches, memberships, documents/review decisions, vehicle assignments, provider offerings; public category/specialty/test/medicine/provider search; admin verification queues and eligibility reasons.

**Client callers:** Partner registry/onboarding/compliance/branches/staff/fleet/catalog; User discovery/profile screens; Rider onboarding/status/vehicle selection; Admin verification/people/catalog pages.

**Checks:** category switching does not approve; branch isolation; rejected resubmission does not remove history; expiry applies even if worker is down; expired vehicle cannot accept; valid renewal restores only eligible listing; stale catalogue revision cannot overwrite a newer price.

**Gate:** a provider visible to a test patient is eligible according to the same server rule that permits its next booking. **External gate:** bank/PAN/GSTIN/registry/vehicle checks are wired in I2, with no fabricated passed results.

### C5 — Booking core, scheduling, pricing and policy execution

**Depends on:** C3-C4. **Output:** a durable booking with authoritative availability, price and policy snapshots.

Work:

1. Define the common booking envelope without forcing all service detail into a mixed JSON document. Reference the patient, booker, provider organization/branch, service offering/version and applicable workflow version.
2. Implement schedule rules, local time zones, leave/holiday exceptions, appointment duration and collection-window capacity. Re-check all relevant resource constraints when reserving.
3. Implement temporary holds with explicit expiration and durable release. Query expiry directly: background TTL cleanup is not an immediate capacity guarantee.
4. Implement a server quote endpoint that resolves item prices, allowed quantities, service charges, approved discounts, deposits and policy versions. Clients display the returned breakdown.
5. Require the accepted quote/reservation version when creating or confirming the booking. Handle catalogue change, expired hold, unavailable provider and replayed submission predictably.
6. Define booking history and actor-specific allowed actions. Frontends may use `allowedActions` for UX, but every command independently reauthorizes.
7. Implement cancellation/reschedule quote and execution separately. A user sees the impact before confirming; server execution recomputes/checks that the quote remains valid.
8. Reschedule by reserving the replacement before releasing the old capacity, within the chosen transaction boundary. Failure must not lose the original appointment.
9. Persist service/policy version and schedule facts used for refunds and penalties. Do not implement the admin demo's two-hour cutoff as the default without approval.
10. Add expiry/reassignment/reminder task scheduling with deterministic time tests. Keep real notification delivery outside this phase.

**Proposed APIs:** `/booking-quotes`, `/reservations`, `/bookings`; booking detail/history; cancellation quote/confirm; reschedule quote/confirm; provider schedules/leave/capacity.

**Client callers:** all User checkouts, reschedule/cancel/detail screens; Partner schedules and booking lists; Admin bookings and concierge cart acceptance. Routes stop passing client-authoritative totals and statuses.

**Checks:** concurrent final-slot claim; overlap across branches/modes; hold expiry versus payment result; repeated submit after timeout; changed price requires renewed acceptance; failed reschedule preserves old booking; two cancellation requests do not create two refunds.

**Gate:** all four service types have a common reference/history and pricing contract, while detailed completion remains service-owned. Missing policy must return an explicit not-configured/capability response rather than silently choosing a sample value.

### C6 — Payments domain, ledger, refunds, COD and settlement obligations

**Depends on:** C5. **Output:** correct internal financial behavior, without a live gateway.

Work:

1. Define the chart of accounts and posting templates with the finance owner: gateway clearing, customer collections, partner payable, platform revenue, tax liabilities, refunds, deposits and COD custody/receivables as applicable.
2. Implement a balanced append-only journal in minor units. Correct mistakes with linked reversals/adjustments, not edits to settled history. Validate currency and balance on every posting group.
3. Model payment intent, attempts, captured/collected amount, unknown outcome, refund requests/attempts, transfer attempts and reconciliation exceptions independently.
4. Build the payment-provider boundary and test evidence processor. Test fixtures use explicit synthetic provider IDs and cannot be enabled against production data.
5. Persist fee/tax/cancellation policy versions and line-by-line rounding outputs. No sample `RATES`, insurance tax percentage, subscription fee or settlement day count becomes a live default.
6. Implement refundable-balance reservation and partial refund allocation, including line discounts/fees where applicable. Refunds return to the captured source according to approved policy; cash refunds require their own approved handling.
7. Implement partner obligations and order-scoped holds. Completion can make an obligation eligible; it cannot by itself establish that an external payout happened.
8. Implement COD exposure at assignment and collection, custody transfers, partner/finance receipt confirmation, discrepancy cases and platform-fee receivables. Keep rider earnings separate from cash being carried.
9. Define how COD platform fees offset future online obligations, and what happens if the payable is insufficient. Do not create a negative payout or silently erase a receivable.
10. Add invoice/credit-note metadata, document numbering policy, original immutable values, and statement queries. Statutory certificates require actual approved data and issuance process; do not fabricate them from UI totals.
11. Build reconciliation queries that compare booking charges, payment evidence, refunds, ledger, holds and transfer state. Expose unresolved differences to finance.
12. Define disputes and gateway chargebacks as distinct cases linked to the same financial obligation where relevant.

**Proposed APIs:** payment intent/status; refund request/status; partner financial statement; settlement eligibility/hold/release; COD collection/receipt/discrepancy; invoice metadata/download authorization; finance reconciliation queue.

**Client callers:** User pay/refund/invoice screens; Partner wallet/bookings/plan billing later; Rider cash/earnings; Admin finance/disputes and detail pages.

**Checks:** journal debits equal credits; duplicate event and distinct events for the same capture create one effect; concurrent refunds cannot exceed available amount; payout-versus-dispute race; COD prospective exposure; receipt confirmation only once; zero/fractional rounding boundaries; gateway timeout remains unknown pending reconciliation.

**Gate:** representative payment, refund, COD and hold scenarios reconcile exactly with synthetic evidence. Production external money movement remains disabled until I3. An admin cannot bypass the evidence model with a generic “mark paid” action.

### C7 — Workforce jobs, handshakes, dispatch and authenticated realtime

**Depends on:** C4-C6. **Output:** work assigned to the correct actor and advanced by durable evidence.

Work:

1. Model typed job stages with stable IDs, required evidence, actor permissions and an assignment version. Keep the useful step UI pattern without using translated titles as persistence keys.
2. Implement job offer, expiry, acceptance, decline, withdrawal and reassignment. Eligibility includes organization/branch, approved skills/documents, current duty, active obligations, vehicle availability and COD exposure.
3. Implement atomic offer acceptance and resource reservation. A second device, stale offer or previous assignee cannot continue an invalidated assignment.
4. Add configurable dispatch rounds and retry/fallback states for ambulance requests. Distance inputs can be explicit synthetic coordinates in core tests; routing/ETA providers are I4.
5. Implement server-owned four-digit handshake challenges with short validity, limited attempts, stage/assignment binding and single consumption. Challenge plaintext is disclosed only to its approved holder; verifier APIs return the result, not the expected code.
6. Define authority at pharmacy pickup, home arrival, lab receipt, ambulance boarding/drop and visit end. Replace the conflicting partner/rider pickup directions with the approved contract.
7. Implement typed evidence for checklist, barcode, photo attachment, vitals and cash. Store units and provenance; do not infer clinical validity from an arbitrary nonempty string.
8. Implement an encrypted/protected local offline command queue where needed, with operation ID, assignment version, device timestamp, server receipt timestamp and retry/rejection status. Money and final completion remain subject to server acceptance.
9. Treat offline verification as a separate decision. Do not distribute expected codes to a verifier and describe that as secure offline verification. Until an approved approach exists, collect provisional evidence and show synchronization/review state; retain an audited safety exception path for emergencies.
10. Add authenticated realtime rooms scoped to the actual booking/job/organization and current membership. Emit only after the transaction commits. Remove access on revocation or reassignment.
11. Include event ID and aggregate version. On reconnect, clients fetch an authorized snapshot/history since their cursor; missed events cannot make the client invent completion.
12. Add in-app notification inbox records and read state. Push/SMS/WhatsApp are later delivery channels; an inbox entry does not mean a phone received it.

**Proposed APIs:** duty sessions, job offers/accept/decline, job detail/stage evidence, reassignment, handshake verification, event history/snapshot, notification inbox. Internal event examples: `booking.updated`, `job.assigned`, `job.updated`, `record.published`, `finance.updated`.

**Client callers:** Rider jobs/steps/duty/navigation/status/cash; Partner assignment and fleet; User tracking; Admin live-trips and assignment tools; shared persistence and new client cache.

**Checks:** two acceptors yield one winner; duplicate step does not collect cash twice; wrong organization/stage/assignment challenge fails; disconnected former rider loses access; out-of-order event ignored/refetched; offline upload after cancellation enters conflict handling; no unauthorized room subscription.

Socket.IO's default delivery is at most once; reconnecting does not automatically recover all missed server events. Persist relevant state/events and implement replay/snapshot recovery. See [Socket.IO delivery guarantees](https://socket.io/docs/v4/delivery-guarantees/). Multi-instance Redis Pub/Sub fan-out is not a durable replay mechanism; its adapter also does not support built-in connection state recovery. See [Redis adapter support](https://socket.io/docs/v4/redis-adapter/).

**Gate:** multi-device work is authoritative and recoverable; no local `advance()` can finalize server work. Real background GPS and notification delivery are deferred to I1/I4.

### C8 — Implement the four service workflows end to end

Each subphase connects User, Partner, Rider where applicable, and Admin before being called complete. Shared foundations are reused; service-specific rules stay in the service module. The sequence below is a recommended development dependency order, not an assumption about commercial launch priority.

#### C8A — Doctors and consultations

**Data:** practitioner/mode, availability, appointment, participant consent, clinical note, prescription version, lab advice and follow-up entitlement if approved.

Work:

1. Support the approved consultation modes explicitly. User code lists clinic, home, video, audio and chat; Partner `Work` is narrower. Do not silently map audio/chat onto an unrelated flow.
2. Book an eligible practitioner/time slot for Self/Family/Other; persist shared-record grants and consultation consent.
3. Implement waiting/arrival/start/end/clinical-publication milestones. Clinic and home flows use their approved handshakes; teleconsultation tracks authorized participation and separate completion evidence.
4. For home visits, use one fulfillment assignment and event stream even if the doctor can access it from both Partner and Rider. The supported app arrangement remains a decision.
5. Implement structured prescription drafts and finalization by the authorized practitioner, with medicine identifiers, dosage fields, instructions and provenance. A warning label alone does not enforce approved medicine restrictions.
6. Publish the final artifact into the correct patient's locker and close visit-scoped grants. Preserve correction/supersession history.
7. Implement no-show, provider cancellation, interrupted consultation, late join and reschedule policies once supplied; expose cases requiring review.
8. Generate the booking's invoice/financial eligibility event exactly once at the approved completion milestone.
9. Support skippable verified-booking ratings; one rating/reply policy and moderation audit.

**API additions:** appointment command endpoints, authorized consultation-session metadata, prescription draft/finalize/correct, lab advice, review submission.

**Acceptance:** clinic booking → approved check-in → clinical output → completion → record and invoice visible to the right patient → one eligible obligation. Test both doctor home-visit surfaces and cross-family denial. Teleconsultation media remains unavailable/test-only until I4; clicking “start call” is not completion evidence.

#### C8B — Retail pharmacy, prescriptions, quotations and delivery

**Data:** Rx request, restricted attachment grant, cart/quote revision, order items, reservation, substitution decision, fulfillment package, batch/expiry details, delivery/return job.

Work:

1. Build server cart validation against the selected pharmacy's offerings and actual availability model. Do not adopt a multi-pharmacy checkout unless explicitly required.
2. Restrict prescription access to authorized pharmacists handling the request. Quotation broadcasting needs a bounded eligible audience and explicit sharing authority.
3. Implement pharmacist approve/reject/request-clearer-copy decisions; enforce medicine-category restrictions using approved master data.
4. Implement quote version, line quantities/prices, valid-until time, delivery/self-pickup option, and customer acceptance. Accept one quote atomically and preserve rejected/expired alternatives for history.
5. Require explicit patient/customer acceptance of any changed cart, generic substitution or price. Preserve original and replacement details and the approver.
6. Separate accepted, packed, ready, assigned, picked-up, delivered/self-picked-up and returned states. Partner pickup completion does not finish the customer booking.
7. Capture stock/batch/expiry and invoice evidence appropriate to the approved stock model. Resolve whether initial stock is an availability toggle or quantity reservation before implementing decrement rules.
8. Integrate rider handover, COD collection, failed-delivery reason, return-to-store and refunds/adjustments. Handle a failed or partial fulfillment without rewriting the original price history.
9. Implement refill schedule opt-in and reminder intents; reorder creates a new validated cart at current availability/prices, not a copy of an old paid order.

**API additions:** pharmacy carts, Rx decisions, quote requests/revisions/acceptance, substitutions, order fulfillment/returns, refill preferences.

**Acceptance:** prescription → two eligible test quotes → one accepted → test payment/COD state → packing → pickup → delivery → one completion and reconciled financial obligation. Test stale quote, unavailable item, rejected prescription, rejected substitution, duplicate delivery and return exception.

#### C8C — Laboratory booking, collection, samples and reports

**Data:** lab order/test snapshots, slot capacity, collection job, specimen/barcode, custody event, rejection/recollection, report version/reviewer.

Work:

1. Support home and centre collection with provider/test capability, preparation instructions and per-window capacity.
2. Assign an eligible phlebotomist for home collection; at-centre check-in follows a separate allowed path.
3. Record patient check, arrival evidence, specimen identifiers, collection timestamp, checklist and handover. Barcodes must be unique in their defined lab scope and linked to the correct patient/order.
4. Record lab receipt separately from worker job completion. Track custody and processing; avoid storing everything as a comma-separated proof string.
5. Implement rejected/lost/inadequate sample handling and linked recollection. Recollection retains the original order/sample history; any no-charge rule needs approved policy.
6. Record promised report deadline and delayed-report status; notify via inbox without pretending external delivery occurred.
7. Publish reviewed/pathologist-authorized report versions into the patient's locker. Corrected reports supersede, rather than overwrite, earlier published versions.
8. Make settlement eligibility depend on the approved report/completion milestone, not merely sample pickup or lab drop.
9. Resolve COD responsibility for lab orders; present fixtures contain COD jobs without a corresponding cash stage.

**API additions:** lab availability/orders, specimen registration/custody, lab receipt/rejection/recollection, report publish/correct.

**Acceptance:** book → collect → barcode/custody → lab receipt → report → patient grant → completion/eligibility. Test duplicate barcode, wrong patient's specimen, lost sample, recollection, late report, invalid author and repeated publication.

#### C8D — Ambulance trips and family SOS lifecycle

**Data:** immediate/scheduled request, patient needs, pickup/drop coordinates and address snapshots, vehicle requirements, dispatch rounds/offers, accepted assignment, trip milestones, fare revision, SOS incident/recipient acknowledgements.

Work:

1. Distinguish immediate from scheduled trips, road ambulance from air enquiry, and ambulance from hearse. Keep government emergency contact actions separate from platform dispatch.
2. Match declared patient needs to approved vehicle/crew capabilities. Eligibility is rechecked at acceptance, not only when the initial candidate list is built.
3. Dispatch through durable rounds with offer deadlines and one atomic winner. Track no-supply, timeout, driver withdrawal and operator reassignment.
4. Implement en-route-to-pickup, arrived, boarded, in-transit and dropped milestones. Partner-side boarding must not produce whole-trip completion.
5. Implement fare estimate/version and final fare components: measured/approved distance, waiting, tolls and add-ons. Differences require the approved explanation/acceptance/review policy; do not copy the sample 100-rupee threshold.
6. Keep the trip execution path independent of a successful payment response. Approved emergency exceptions and missing-handshake handling are audited and must not strand a patient.
7. Add location event schema with freshness, accuracy, assignment and device/server timestamps; core tests use synthetic input. Maps, geocoding, routing and background capture arrive in I4.
8. Implement family SOS as an incident with authorized recipients, last-known location, acknowledgement states, safe/closed state and an audit trail. Dispatch an ambulance only through a separate explicit action/policy.
9. Implement operator no-accept/escalation states. Never label an alert delivered or acknowledged from a local timer; external channel delivery results arrive in I1.

**API additions:** ambulance requests/dispatch acceptance/trip commands/fare review, authorized location ingestion/read, SOS create/acknowledge/mark-safe and operator escalation.

**Acceptance:** competing offers → one driver/vehicle → boarding/drop → independent payment and fare evidence → completion. Test stale location, vehicle expiry, driver withdrawal, no acceptance, payment outage, repeated SOS and revoked family contact. Live emergency readiness is not claimed until I1/I4/I5.

### C9 — Operational admin, support, content, privacy and reporting

**Depends on:** owning domains from C2-C8. **Output:** staff can run and reconcile the core platform through authorized APIs.

Work:

1. Connect admin list/detail pages to paginated server queries with canonical links and field-filtered responses. Remove `updateState` as a production mutation interface.
2. Add operation-specific commands: document decisions, suspension, assignment, cancellation, fare review, dispute resolution, refund approval and finance receipt confirmation. Re-check role/scope in the server command.
3. Implement support conversations, attachments, internal versus customer-visible notes, reopen/close history and approved response commitments. Do not promise a support SLA from a fixture.
4. Implement disputes as evidence-bearing cases with an atomic order-scoped hold. Resolution proposes refund/release actions; external execution and confirmation remain separate.
5. Implement misconduct/SOS ownership, acknowledgement, contact attempts and resolution with relevant access restrictions. Escalation deadlines come from the operations policy.
6. Implement concierge requests with photo/voice attachment metadata and callback notes. A cart is a versioned proposal; only the authorized customer accepts it. If it spans services/providers, preserve separate bookings and financial allocations instead of an opaque combined charge.
7. Complete account export/deletion cases with identity verification, approval rules, retention/legal-hold explanations, resumable jobs and a completion receipt. Remove caches/grants/sessions and downstream copies according to policy.
8. Add legal/content versions, language review workflow, message-template validation and platform banners/service quick actions. Server configuration must have safe defaults and rollback history.
9. Add health camp capacity, registration, cancellation, waitlist promotion and attendance. Count identifiable registrations consistently with the user app's multi-person registration behavior; never deduplicate only by display name.
10. Build operational dashboards and financial reports from persisted records/journal entries. Define booking count, GMV, collected cash, platform revenue, payable, refunded and settled independently.
11. Add bounded asynchronous CSV/Excel exports where needed; role/date filters apply to export as well as UI. Reuse the existing CSV formula-escaping rule and add temporary download authorization/audit.
12. Connect partner/rider financial and operational metrics to the same definitions; remove fabricated chart distributions and seed UTRs.
13. Implement actual web portal forms/views required for the four-service scope. They reuse server contracts and action rules; their present `PortalPage` shells do not become functional merely because endpoints exist.

**API groups:** admin verification/operations/cases/finance/staff/audit, support, concierge, reviews, privacy, content/camps/templates/legal, settings/reports/exports. These endpoints call owning domain services; admin does not bypass invariants.

**Checks:** every sensitive action by allowed and denied roles; aggregate totals reconcile to drill-down rows; export respects hidden fields/filters; formula injection; concurrent camp last seat and waitlist; deletion retry and legal hold; support attachment visibility; dispute hold versus payout race.

**Gate:** every initial admin capability has real server data or an explicit unavailable/deferred state. Proposed commercial/paid-ad features are covered in F5 unless separately moved into the initial scope.

### C10 — Cross-app integration and core-backend acceptance

**Depends on:** C0-C9. **Output:** a reproducible core release and precise integration handoff.

Work:

1. Replace local business stores incrementally with server reads/commands. Keep display preferences locally; maintain only justified drafts/cache/offline commands, scoped by identity.
2. Migrate route parameters, type imports and ID mappings together. Replace string-based patients/providers, rupee totals, step indexes and synthetic approval/payment states.
3. Remove production demo-next buttons, fake calls, local approval, automatic refunds/deposits, fallback auth, frozen clocks and fabricated data. Keep isolated demo/test builds explicitly separated.
4. Do not upload existing device demo data into production. If real pilot data is later identified, create an explicit validated migration/import plan; do not guess which local entries are genuine.
5. Run four multi-actor workflows using the real backend and test adapters. Use separate sessions/devices/browser contexts to expose synchronization and scope errors.
6. Add recovery scenarios: API restart, worker restart, lost response, duplicate command, stale client, network reconnect, dependency unavailability and conflicting admin/user actions.
7. Verify all three apps and web/admin handle loading, empty, stale, denied, unavailable, retry and conflict responses while preserving accessibility and existing navigation.
8. Add contract compatibility checks for supported older mobile versions. Feature-gated categories/modes stay unavailable if the client lacks the needed schema/steps.
9. Deliver endpoint/OpenAPI documentation, data/index map, state-transition tables, test fixtures, migration commands, integration interfaces, decision register and release/rollback notes.

**Core acceptance gates:**

- No cross-user/family/partner/branch data leakage in authorization tests.
- One booking/resource winner under contention; one monetary posting per business event.
- Every booking's task completion, payment, refund, hold and settlement states agree with the service rules.
- Server restart loses neither committed work nor pending durable obligations.
- No production path accepts local dummy credentials, mock verification, sample job data or simulated external success.
- Each external dependency advertises its unavailable/not-configured state and has a tested fixture contract.
- Core tests pass, and the three pre-existing User failures are either corrected or explicitly resolved with evidence.

**Result:** backend release D is ready for separate integration work. Real OTP login, payments, external file delivery, verified video calls and reliable background emergency alerts still require the next track.

## 5. Separate external-integration track

This track starts after the initial backend releases, per the user's instruction. Provider names in older documents are candidates, not decisions. The core should expose the narrow interfaces needed by its actual flows; it should not contain speculative wrappers for every provider in the market.

### I1 — Real identity verification and notification delivery

**Inputs:** approved login methods, client-owned SMS/email/WhatsApp/push accounts, approved message templates, sender registrations where applicable, credentials and delivery policies.

Work:

- Connect challenge delivery to the selected services; verify provider request authentication and delivery callbacks using established SDKs/implementations.
- Keep challenge verification and retry/attempt controls server-owned. Resend invalidation and channel switching must not leave unintended valid challenges.
- Implement device-token registration/revocation, notification preferences, template/localization version and delivery attempts.
- Distinguish queued, provider accepted, delivered where observable, opened and acknowledged. SOS acknowledgement must come from the recipient/operator, not a push receipt.
- Add bounded retry, backoff, expiry, dead-letter/operator recovery and spend controls. Avoid sending obsolete appointment or emergency notifications after cancellation/closure.
- Redact clinical text in notification previews; choose whether a protected link or attachment is permitted based on consent and the channel policy.
- Test Android/iOS foreground/background behavior and actual devices. OS permissions, silent mode and termination constraints must be accurately reflected in the product.

**Acceptance:** real test destination receives the correct versioned challenge/message; callbacks are idempotent; delivery failure is visible; preference withdrawal and session/device revocation stop inappropriate delivery. No successful-login claim on delivery failure.

### I2 — Production private files and external verification

**Inputs:** chosen storage/region/key-management/scanning services, file-retention policy, verification providers and approved document matrix.

Work:

- Connect upload intents to private object storage. Enforce size, MIME/content checks, ownership, object-key scope, quarantine and malware scan state before clinical/identity documents become readable.
- Use encryption with independently managed versioned keys through established platform/library mechanisms. Define key access, rotation and backup/restore; never derive health-data keys from session/JWT secrets.
- Issue short-lived authorized downloads; never store public URLs for prescriptions, reports or KYC. Record access and manage the small residual window of already-issued links when grants are revoked.
- Clean up abandoned multipart/uploads, rejected files, expired exports and deleted records. Reconcile missing/orphaned objects with database metadata.
- Connect approved bank, PAN/GSTIN, professional/facility and vehicle checks. Preserve provider evidence and result timestamp; handle unavailable/manual-review paths honestly.
- Treat bank-detail changes as a versioned, step-up-authorized, reverified workflow; decide treatment of pending settlement obligations during changes.
- Implement document/PDF rendering and clinical signing requirements as approved. “Uploaded signed PDF”, platform-generated PDF and qualified digital signature are distinct artifacts.

**Acceptance:** private files cannot be read cross-tenant or after grant expiry; invalid/oversized/unsafe files stay quarantined; key rotation/restore preserves authorized readability; verification outage never converts pending to approved; bank-change and pending-payout cases are tested.

### I3 — Payment gateway, refunds, partner transfers and reconciliation

**Inputs:** selected gateway product, actual account eligibility, payment/currency support, split-settlement model, linked-account onboarding, approved financial policies and finance sign-off.

Work:

- Integrate hosted/SDK checkout without collecting card credentials on the application backend. Create gateway orders/intents from server-calculated amounts and currency.
- Implement a dedicated webhook route with raw request bytes available before generic JSON parsing where required by the selected provider. Verify authenticity using official SDK/documented mechanisms.
- Durably accept webhook inbox events with provider/account/event uniqueness; process asynchronously. Acknowledge only when the event has been durably accepted or recognized as an existing accepted event.
- Handle duplicate and out-of-order events, multiple attempts for the same booking, delayed capture, expired booking holds and unknown external outcomes.
- Integrate refund attempts, linked accounts, split transfers/settlements and reversals using their actual API semantics. Do not assume every endpoint supports the same idempotency header.
- Reconcile API/webhook evidence with provider settlement reports and bank references. Track held/failed transfers, provider fees, refunds after transfer and chargebacks as distinct cases.
- Ensure a successful checkout UI is provisional until server verification. If a payment arrives after capacity expires, apply the approved rebook/refund/review policy instead of overbooking.
- Validate international card/NRI requirements separately from currency support; payment availability cannot be inferred from a web form.
- Give finance a controlled retry/reconcile workflow with audit; never “fix” discrepancies by editing journal history.

For the Razorpay candidate mentioned in the repository, its documentation requires validating raw webhook payloads and handling duplicates/out-of-order events. Use those requirements only if that provider is selected. See [webhook validation and testing](https://razorpay.com/docs/webhooks/validate-test). Its marketplace product describes linked accounts, splits and settlement functionality, with eligibility prerequisites; obtain account-specific confirmation before choosing it. See [Route documentation](https://razorpay.com/docs/payments/route).

**Acceptance:** sandbox capture, failure, retry, refund, transfer, hold/release and reconciliation all match the ledger; provider outage and duplicate processing produce no double charge/refund/payout. Controlled live validation, if later authorized, is a separate launch activity.

### I4 — Maps, background location, consultations and calling

**Inputs:** maps/geocoding/routing provider, call/video/chat provider where applicable, approved phone-visibility policy, mobile development builds and device test access.

Work:

- Implement foreground/background location capture with explicit permission and active-duty/job rules. Server accepts only eligible device/assignment streams and records freshness/accuracy.
- Batch/throttle ingestion and fan-out, recover after network loss, and stop unauthorized tracking after work ends. Do not keep broadcasting stale coordinates as live movement.
- Integrate geocoding and route estimates; separate straight-line proximity, routed distance, estimated fare and final fare evidence.
- Use authenticated consultation-room creation and short-lived participant credentials. Restrict participants to the appointment and current role; store provider room/event references.
- Track join/leave/interruption/reconnection and completion conditions. Recording is a separate consent/retention decision, not automatically enabled.
- Implement in-app chat history, attachments, participant scope and moderation requirements; integrate masked/direct calling according to approved category policy.
- Test emergency and job alerts under background, screen lock, permissions denied, low network, terminated app and battery restrictions. State exactly what the platform can observe.
- Keep browser live tracking disabled by default as the existing config specifies; server enforces the browser capability, rather than only hiding a map.

Expo SDK 58 documentation describes platform-specific background-location requirements and development-build limitations. Native behavior needs device validation; backend work cannot remove those OS constraints. See [Expo SDK 58 location documentation](https://docs.expo.dev/versions/v58.0.0/sdk/location/).

**Acceptance:** correct patient sees only the assigned job's permitted live data; worker logout/reassignment ends old access; consultation participants cannot join another room; terminated/offline states do not falsely promise active tracking or alert receipt.

### I5 — Initial production readiness and measured scaling

**Inputs:** actual hosting choice, target traffic, service objectives, recovery/retention targets, launch geography and support ownership. These are deliberately not invented in this plan.

Work:

1. Provision separated environments with private database/network access, TLS, secret management, least-privilege identities and production feature gates.
2. Configure transaction-capable database availability, explicit indexes, backups and restore access. Perform an application-level restore rehearsal including clinical files, encryption keys and financial reconciliation.
3. Set deployment strategy with health/readiness, graceful drain, migration ordering and rollback. Test old/new API compatibility with mobile clients that cannot update immediately.
4. Verify dependency provenance/vulnerabilities and reproducible builds; remove all test fixtures and mock integration credentials from production bundles/configuration.
5. Run authorization, credential/session, upload, privacy and business-logic security testing. Assess external libraries through normal defensive review and secure implementation checks.
6. Run workload-specific load/soak tests with agreed targets. Measure read latency, booking contention, worker lag, webhook delay, database pool/index behavior and location fan-out.
7. Scale API, workers and realtime independently only where measurement identifies a bottleneck. Add distributed throttling/fan-out support before multiple instances depend on shared ephemeral state.
8. Configure actionable alerts and runbooks for payment uncertainty, stuck refunds, payout discrepancies, expired compliance still visible, overdue reports, no ambulance acceptance, failed notifications and backup failures.
9. Test degraded modes deliberately. Browsing may use a recent safe cache; payment mutation, clinical grants and eligibility must not fall back to untrusted or stale local authority.
10. Reconcile legal/clinical/financial policy approvals and original SOW acceptance with the actual delivered capabilities. Complete a controlled user/partner/rider/admin UAT using approved data.

**Gate:** agreed production criteria are measured and met. Until targets and operational ownership exist, label this gate pending rather than assign arbitrary availability or recovery numbers.

## 6. Full-scope extension phases

These phases retain all services present in the project while keeping the first backend releases focused. Their ordering can change once category priorities are supplied. No later service should be enabled merely because a generic form can collect its fields.

### F1 — Additional appointments and verified directories

**Dependencies:** appointments, records, consent, provider eligibility, catalogue and admin content/imports.

Scope:

- Radiology: modality, facility/resources, preparation, booking, authorization/consent, report/image references. Resolve its missing dedicated User mapping before implementation.
- IVF: appointment/case milestones and restricted documents/consent; do not represent the whole treatment as one automatically completed visit.
- Dialysis, sleep studies and orthotics: required resource capacity, repeated visits where applicable, order/report output and qualified provider requirements.
- Optician/hearing-aid paths: distinguish clinical appointment, prescription, goods sale, fitting and follow-up rather than using one ambiguous `service` payload.
- Hospital, PM-JAY and insurer directories: source provenance, effective dates, last verification/update, region filters and safe external links.
- Imports: staged CSV/Excel upload, schema validation, duplicate matching by stable source key, preview, per-row error report, approval, batch identity and reversible changes where safe. Preserve the existing CSV escaping/quoted-field tests.

**New data:** directory/import batch/source version; service-specific appointment requirements only where needed. **APIs:** reviewed directory queries/import jobs; typed extensions to existing appointment/offering endpoints.

**Acceptance:** a category's document and resource rules hold across all clients; import reapplication is idempotent; bad rows do not overwrite valid data; historical bookings keep the old service/config version. Directory inclusion does not falsely certify real-time eligibility or insurance coverage.

### F2 — Rentals, oxygen/refill, equipment and resale/buyback

**Dependencies:** orders, jobs, money/deposit accounts, private evidence, provider eligibility.

Work:

1. Model serialized or pooled assets, stock location, reservation periods, availability, delivery, installation, maintenance and inspection status.
2. Implement rental agreement/version, charging period, extension, early return, overdue handling and deposit liability. Business policy decides what charges apply.
3. Track delivered/returned asset identities and condition evidence. Deposit refund occurs after the approved inspection/adjustment decision, not automatically at a UI's final step.
4. For oxygen, separate sale/rental/refill, cylinder custody/exchange and delivery evidence. Safety checklists/calibration and clinical guidance need qualified approval; do not turn sample sizing constants into prescribing logic.
5. For home ICU bundles, track equipment plus care-service components, capacity and individual fulfillment responsibilities while preventing duplicate setup/deposit charges.
6. Implement purchase/buyback/resale: seller ownership declaration, moderation, condition, quote/acceptance, listing reservation, pickup/delivery, payment/dispute and closure.
7. Handle transport choices according to capability; an external carrier link is not a confirmed logistics booking.

**New data/APIs:** assets/reservations, rentals/extensions/returns/inspections, deposit decisions, refill/exchange jobs, resale listings/moderation/offers, buyback quotes.

**Acceptance:** asset cannot be rented twice for overlapping periods; cancelled reservations release correctly; repeated inspection cannot refund twice; approved deductions and refunds reconcile; rejected resale listing cannot be purchased; source owner/provider isolation holds.

### F3 — Nursing, caretaker, rehabilitation, therapy and packages

**Dependencies:** schedules, workforce skills, clinical records, incidents, money and the job engine.

Work:

1. Model care plans, shifts/occurrences, package/session entitlements, staff rosters and required qualifications.
2. Keep each occurrence's assignment, attendance, start/end handshake, care log and exception history. Completing one visit cannot complete a six-session package.
3. Handle recurrence generation, schedule edits, worker replacement, leave, missed/partial shift and package pause/cancellation through approved policies.
4. Separate medical tasks requiring prescription/qualified personnel from non-clinical assistance through reviewed capability rules, not English-label regular expressions.
5. Capture typed vitals and care evidence with restricted visibility; allow correction with provenance. Route misconduct/safety reports into the common incident workflow.
6. Support rehabilitation and therapy modes/durations after resolving contradictory draft requirements; model gym passes as entitlements/access if that is the approved product.
7. Define service/occurrence/package settlement granularity and cancellation allocation. Prevent duplicated earnings when worker assignments change.

**New data/APIs:** care plans, shift series/occurrences, rosters, session packages/consumption, care logs, replacement requests and package adjustments.

**Acceptance:** recurrence does not double-generate; worker cannot overlap incompatible shifts; each session consumes at most one entitlement; replacement retains evidence and financial ownership; clinical permissions survive neither delegation withdrawal nor staff removal.

### F4 — Blood requests, Mediclaim and separate hearse/air-enquiry services

**Dependencies:** verified providers, private records, quotes, chat/support, trips and policy approval.

Scope and implementation:

- **Blood bank:** component/group inventory with update timestamp, licensed facility identity, request document, reservation/response lifecycle, collection confirmation and moderation. Do not treat reported inventory as guaranteed availability.
- **Donors:** opt-in listing, contact privacy, availability/deferral history, request response and report/block tools. Clinical matching and eligibility rules need reviewed source/version; the current demo is not an independent medical approval.
- **Blood chat:** request-bound participants, reporting and retention. Keep monetary processing separate from prohibited or unsupported blood-sale behavior; service charges, if any, need approved policy.
- **Mediclaim:** directory, enquiry/new/renew/port request, authorized intermediary, consent, quote revision, acceptance and policy-document references. Real issuance/payment/commission follows approved insurer/broker integration and business authority; do not copy the demo's fixed insurance GST.
- **Hearse:** separate category, required vehicle/documents, respectful transport workflow, booking/fare/handovers and its own service labels. Do not share emergency ambulance ranking/alerts automatically.
- **Air ambulance:** enquiry/assessment/quote/confirmation workflow, not an instant road-dispatch approximation. Scope and supplier responsibilities remain explicit.

**Acceptance:** expired inventory and stale requests are distinguishable; unauthorized donor/clinical data stays private; insurance cannot become issued from a local status change; hearse cannot appear as emergency ambulance supply; air quote is not misrepresented as dispatched transport.

### F5 — Commercial plans, promotions, membership and platform rider pool

**Dependencies:** approved commercial scope/policies, financial integration, content review, reporting and stable core usage metrics.

Work:

1. Partner plans: effective terms, enrolment/version, billing period, renewal, grace/downgrade and service-fee calculation. A plan change must not retroactively change old obligations.
2. Coupons/referrals: eligibility, funding owner, budget, reservation/redemption/reversal, limits and abuse review. Atomically reserve campaign budget so concurrent checkouts cannot overspend it.
3. User membership: individual/family entitlements, benefit usage, expiry, refunds and provider reimbursement. Family relationships and membership entitlement are different records.
4. Paid placements: district/placement/position/time window, capacity hold, shared/exclusive occupancy, creative versions, moderation, approval/payment independence, waitlist and pause/refund/credit.
5. Ad serving: published eligible content, contextual region/category targeting, rotation/frequency policy and sponsored labeling. Clinical records must not feed ad targeting.
6. Attribution: stable impression/click IDs, deduplication, booking attribution window, daily aggregates and reconciliation with placement charges. Current sample views/taps do not seed analytics.
7. Platform rider pool: separate workforce ownership, dispatch eligibility, pay rules, incentives, COD receivables and verified payouts. Do not apply platform pay rules to partner-paid staff accidentally.
8. Offers and placement rules in current docs remain suggestions unless explicitly approved for real operations. Emergency availability/ranking stays outside paid promotion decisions.

**New data/APIs:** plans/subscriptions/billing, memberships/entitlements, campaigns/redemptions, placements/inventory/creatives, ad events, rider pay policies/payouts.

**Acceptance:** no double slot sale or budget overspend; creative edit invalidates obsolete approval; paused/expired/noncompliant provider ad disappears; unused credit/refund is recorded once; membership benefit is not consumed twice; rider pay and customer COD reconcile separately.

### F6 — Specialized integrations and full-platform acceptance

**Dependencies:** relevant F phases and explicit provider/clinical/business approval.

Work:

- Wholesale/central warehouse: supplier agreements, master/inventory ownership, allocation, shipment, cancellation/return and reconciliation. Integrate third-party logistics only when selected; handle tracking callbacks and failed/returned delivery.
- ABHA/ABDM: complete applicable onboarding/approval and consent interoperability with the selected official program/interfaces. Implement identity linking, consent revocation, record-exchange provenance and provider sandbox certification before activation.
- AI report explanation, trends or medicine assistance: define permitted output, approved data processors, consent, minimization, qualified review/escalation and evaluation cases. Keep decision support separate from prescriptions and pharmacist approval; do not ship an unreviewed automatic clinical decision path.
- Voice search/concierge transcription: actual recording permissions, consent, language support, secure upload and transcript confidence/correction. Existing timer-only voice UI is not a capture implementation.
- Dynamic categories: compose reviewed existing engines/fields/step types with a schema version and client capability check. A genuinely new clinical workflow or step still requires code and validation; “no app update” is not permission to execute arbitrary server-provided code.
- Complete User/Partner/Rider/Web/Admin coverage, business exception scenarios, privacy/retention behavior, operational runbooks and original-SOW traceability across every enabled category.

**Acceptance:** every enabled category has approved data requirements, a complete multi-actor flow, failure recovery, financial reconciliation where applicable and production monitoring. Unapproved capabilities remain visibly unavailable, not represented by sample success.

## 7. Query design, scalability and efficiency

### Index/query plan

Finalize exact indexes from measured query shapes and explain plans. The following is a design checklist, not an instruction to create every possible index before a query exists.

| Collection/domain | Main query or contention point | Candidate index/constraint |
| --- | --- | --- |
| Login identities | Locate an account by normalized identifier in the approved account context | Unique normalized identifier plus context, according to contact-sharing decision |
| Memberships | Actor access to organization/branch; current active permission | Actor + organization + status; unique appropriate membership scope |
| Provider offerings | Active eligible category in service area, sorted/paginated | Region/category/visibility plus stable pagination key; geospatial field/index for coordinates where needed |
| Bookings | Patient history, provider branch work queue, admin status/date filters | Separate patient/date/ID and organization/branch/status/schedule/ID compound indexes; avoid one universal huge index |
| Appointments | Resource occupancy and capacity windows | Resource/date/window identity with atomic capacity or occupancy guard; overlap checked by the chosen reservation model |
| Quotes | Current request's eligible quotes and one accepted winner | Request + status/expiry; unique accepted allocation or guarded request state |
| Job offers | Rider's active offers; expiry scan | Assignee/scope + status + deadline; unique active assignment/resource reservation where policy requires |
| Vehicles/presence | Eligible near pickup with fresh duty/assignment | `2dsphere` location plus selective status/region queries; freshness filtered explicitly |
| Payment evidence | Lookup external payment/order/event | Unique provider + account/environment + external ID; indexed internal booking link |
| Journal/postings | Statement by account and effective time; one posting per source effect | Account + time + ID; unique business-effect key; transaction/group ID |
| Refund/settlement work | Pending/unknown/retryable state | Status + due/retry timestamp; unique external operation identity |
| Compliance | Scope's required docs; next expiry reminders | Subject/scope/document type/version; review status + expiry date |
| Record grants | Subject/recipient/record access at current time | Patient/recipient/record with status and expiry; every read checks expiry even before cleanup |
| Inbox/outbox/tasks | Ready work; safe claim; retry after worker crash | Processing state + available time + ID; unique event/consumer or provider-event identity |
| Notification inbox | User unread/recent notifications | Recipient + read state/date + ID; bounded retention policy |
| Audit/access logs | Target history and authorized actor/time investigation | Target type/ID/time; actor/time; retention/archive strategy |
| Reports/exports | Daily metrics and requested export status | Date/region/category aggregates; requester/status/date for export jobs |
| Later assets/ads | Prevent overlapping asset/placement allocation | Bounded allocation units or transactional occupancy, scoped by asset/placement/time |

Avoid uncontrolled regex scans over every catalogue field, deep offset pagination, unbounded `$lookup` chains on hot routes, large embedded status/proof arrays and returning full clinical documents in list responses. Use projections and bounded pages; read-only lean queries where appropriate. Add a dedicated search system only after indexed MongoDB queries cannot meet measured discovery needs.

### Cache policy

| Data | Suitable approach | Correctness restriction |
| --- | --- | --- |
| Published category/translation/legal metadata | Versioned cache, ETag/conditional read; static/CDN delivery when infrastructure exists | Clients must retain version and support rollback/fallback |
| Public provider/search results | Short bounded cache if needed; invalidate on catalogue/eligibility changes | Revalidate eligibility and price at booking; do not expose expired listings indefinitely |
| Booking detail and work queues | Client cache with event invalidation/refetch | Mutation authorization and prior-state checks always use current server data |
| Clinical files/records | Private authorized access with minimal protected local caching | Never place in a public shared cache; revoke future access and document signed-link residual lifetime |
| Money, holds, COD exposure | Authoritative transactional reads/commands | Cache must not authorize payment, refund, assignment or payout |
| Location/presence | Short-lived latest-position store plus bounded retained evidence as approved | Stale data marked stale; never substitutes for an accepted assignment |

Do not introduce a blanket cache layer around every service. Cache repeated expensive reads after measuring them; define invalidation and failure behavior with each cache.

### Background work and backpressure

- Separate interactive API work from exports, PDF generation, scanning, message fan-out and reconciliation.
- Persist job intent before acknowledging durable work. Workers claim bounded batches, record attempts, use leases/visibility timeouts, and recover after termination.
- Make each handler idempotent at the business boundary. At-least-once delivery is expected; exactly-once external delivery is not promised.
- Use bounded concurrency per external provider and work class. A campaign export or bulk notification must not starve ambulance/booking operations.
- Apply retry backoff with jitter and an upper bound; terminal failures need an observable review queue and authorized replay action.
- Keep scheduled work rebuildable from authoritative records: expiring holds, licence reminders, subscription billing and reconciliation should not depend on a timer existing in one process's memory.
- Preserve pending durable work across deployments. Cancellation or superseded versions are checked when a delayed task executes.

### Scaling decisions based on evidence

| Observed problem | First response | Later change only if still necessary |
| --- | --- | --- |
| Slow discovery/list queries | Inspect query plans, indexes, projections and page limits | Dedicated search/read model |
| CPU-heavy reports/PDFs affect bookings | Move to bounded worker queue; stream exports | Separate reporting compute/store |
| API concurrency exceeds one process | Stateless horizontal replicas, tested shared sessions/throttling and DB pool budgets | Split specific domains only if independent operational need is demonstrated |
| Location traffic dominates | Batch updates, reduce fan-out, keep latest state separate from durable business events | Independent tracking ingestion/process/storage |
| Realtime requires multiple instances | Compatible adapter, private shared store, reconnect/replay tests; sticky routing if selected transports require it | Separate realtime deployment |
| MongoDB working set/throughput pressure | Correct indexes, archival/retention, bounded documents, capacity tuning | Evaluate partitioning/sharding with a measured shard-key design |
| One provider outage blocks other work | Timeouts, circuit isolation, per-provider queues and reconciliation | Provider redundancy only with an explicit need and compatible business semantics |

Microservices, Kubernetes, Kafka, global active-active deployment and sharding are not initial prerequisites. Their added operational cost requires evidence and explicit objectives. Preserve module boundaries so extraction remains possible without paying that cost now.

### Capacity worksheet to complete before I5

No numeric sizing is assigned without the user's actual operating targets. Collect:

| Input | Used to calculate |
| --- | --- |
| Active users and peak concurrent sessions by actor | API/session/realtime concurrency |
| Bookings per day, peak creation rate and service mix | Write rate, capacity contention and worker throughput |
| Concurrent tracked jobs and location interval | Location ingestions per second = active tracked jobs / interval seconds |
| Average authorized viewers per active job | Approximate location deliveries per second = ingestion rate × viewers, before batching/coalescing |
| Files per booking, mean/max size and retention | Object-storage growth, scan bandwidth and download egress |
| Notifications by channel, call minutes and verification attempts | External service cost and retry budget |
| Required availability, peak latency and acceptable data loss/recovery time | Topology, redundancy, backup frequency, alerting and restore gates |

Record latency percentiles, error rates, event/worker lag and cost per completed booking under the chosen workload. Set acceptance thresholds before the load test; report actual measured results rather than declaring “scalable” from architecture alone.

## 8. API and authorization inventory

### Proposed API surface by owner

These are resource groups and representative commands, not a final OpenAPI specification. Keep `/api/v1` and publish precise request/response schemas in C1 and the owning phase.

| Owner | Reads | Commands |
| --- | --- | --- |
| System/platform | Existing health/readiness/config, approved client capabilities | Versioned private setting changes with audit |
| Identity | Current actor, sessions, assigned memberships | Challenge/session create, refresh/revoke, invite/accept/reset, role change |
| Patients/family | Profile, addresses, family authority, consent versions | Profile/address update, invitation decision, delegation grant/revoke, consent/withdrawal |
| Records/files | Record metadata/version, granted file access, access history | Upload intent/complete, publish/correct, grant/revoke, privacy request |
| Providers | Organization/branch/profile, documents/reviews, eligibility, workforce | Onboard/submit, resubmit, review, suspend/restore, membership/vehicle assignment |
| Catalog | Categories, specialties, tests, medicines, offerings, search | Reviewed master/offering revisions, activation/service-area updates |
| Appointments/bookings | Availability, quote, booking summary/detail/history | Reserve/create, confirm, cancel/reschedule quote and execute, service-specific transitions |
| Pharmacy/quotes | Rx requests, quotes/revisions, order fulfillment | Rx decision, quote/accept, approve substitution, pack/handover/return |
| Lab | Orders, collection windows, specimens/reports | Collect/receive/reject/recollect, report publish/correct |
| Trips | Requests/offers, trip detail, permitted location/fare | Accept/reassign, boarding/drop, fare submit/review, no-supply/escalation |
| Jobs/handshakes | Current offers, job/stage instructions, required evidence | Accept/decline, evidence submit, challenge verify, controlled override |
| Finance | Intent/refund/settlement states, statements, reconciliation, invoices | Create attempt/refund, place/release hold, COD custody receipt, verified evidence processing |
| Support/operations | Conversations, cases, incidents, concierge proposals | Message/evidence, acknowledge/resolve/reopen, dispute decision, customer cart acceptance |
| Content/notifications | Published content, inbox, legal versions, camps | Draft/review/publish, register/cancel/attend, preference/read update |
| Reports/admin | Authorized queue/list/detail, filtered aggregates, export status | Create export, staff action and governed settings mutation |
| Integrations | Minimal operational status for authorized staff | Provider-specific authenticated webhook and recovery endpoints |

Use resource-specific commands for consequential state changes. Scope authorization to the referenced object in every endpoint; guessing another resource ID must not reveal its fields or existence beyond the chosen error policy.

### Minimum action/field policy

| Actor | Allowed domain scope | Sensitive restrictions |
| --- | --- | --- |
| Patient account | Own records/bookings and explicitly delegated beneficiaries | Paying for another adult does not give unrestricted health access |
| Partner owner | Authorized organization/branches, financial settings as permitted | No unrelated organization's patients; bank changes need stronger verification |
| Partner manager/desk staff | Assigned branches and approved operational tasks | Bank/payout/clinical views depend on explicit permission, not screen visibility |
| Practitioner | Assigned consultations and granted clinical data | Only qualified authorized actor can finalize relevant clinical output |
| Pharmacist/lab reviewer | Assigned requests/reports within licensed role and scope | Only required patient documents; clinical decisions require role authority |
| Rider/field worker | Current authorized offers/jobs, minimal patient/contact/location | No broad patient history or partner financial/bank data; former assignee loses access |
| Verification staff | Required onboarding documents and review actions | No unrelated patient health data or payout execution |
| Operations/concierge | Assigned operational cases and necessary booking fields | Cannot silently authorize customer cart/payment or override clinical consent |
| Finance staff | Journal, invoices, refund/settlement/COD cases | No broad clinical records; cannot fabricate external money confirmation |
| Support/content staff | Permitted cases/moderation or content publication | Clinical reveal and financial commands require separate grants |
| Super admin | Explicit privileged administration with full audit | Not an automatic bypass for clinical purpose, financial invariants or retention rules |

The exact role matrix must be approved. Implement deny-by-default checks and test positive/negative cases while that matrix is finalized. New roles must map to known capabilities, not arbitrary strings that silently confer permissions.

## 9. Testing and acceptance strategy

### Test layers

| Layer | What belongs here | Important examples |
| --- | --- | --- |
| Pure rules | Deterministic state, money, dates and eligibility logic | Approved rounding, cancellation quote, licence boundary, allowed transitions |
| Database integration | Real MongoDB transactions/indexes and simultaneous commands | Last slot, one dispatch winner, duplicate evidence, refund reservation, hold/payout contention |
| API/security | Validation, role/object/field access, session/cookie behavior | Cross-family/partner denial, mass assignment rejection, safe error response |
| Contract compatibility | Shared schemas and old/new client interpretation | Status/capability evolution, money units, pagination, empty response handling |
| Adapter contract | Selected provider's documented request/response behavior | Callback authentication, unknown timeout, retry, provider-specific idempotency |
| Multi-client workflow | User + Partner + Rider + Admin on the same backend | One common booking, actual assigned actor, common invoice/hold/report state |
| Native/browser behavior | Real device/UI/network restrictions | Background GPS/push, upload interruption, secure storage, accessibility |
| Load/recovery | Agreed performance and data-recovery objectives | Soak, backlog drain, database failover, restore, deploy/rollback |

Use synthetic test data throughout automated suites. Keep an injectable clock for expiry/time-zone scenarios. Add one small test for each new nontrivial shared rule, plus integration tests where concurrency or persistence changes the behavior. Do not replace database race tests with a mocked repository returning sequential results.

### Required initial-service scenarios

| Scenario | Success evidence | Failure/recovery variant |
| --- | --- | --- |
| Doctor clinic visit | Unique slot, consent, check-in, authorized clinical output, correct locker/invoice | No-show, duplicate finalization, revoked grant, reschedule conflict |
| Doctor home visit | One worker assignment, start/end evidence, same state in both permitted apps | Reassignment during network loss; old worker's queued command rejected/reviewed |
| Teleconsultation | Authorized room participants and approved completion/artifact rules | Provider call failure, late join, disconnect, room reuse denied |
| Pharmacy quote delivery | One accepted quote, approved Rx/substitution, pickup/delivery, reconciled payment/COD | Quote expiry, unavailable item, failed delivery, return, duplicate cash collection |
| Lab home collection | Capacity, specimen identity/custody, lab receipt, published report | Wrong barcode, rejected sample, recollection, delayed/corrected report |
| Ambulance | Eligible vehicle/crew, one acceptance, boarding/drop, distinct fare/payment | No supply, payment outage, stale GPS, worker withdrawal, emergency override |
| Family SOS | Incident created; recipient delivery/acknowledgement distinguished | No network, revoked contact, denied push, duplicate tap, mark-safe after delay |
| Finance dispute | Only relevant obligation held; resolution and ledger reconcile | Payout race, partial refund, gateway unknown outcome, chargeback after settlement |
| Compliance renewal | Expired capability blocked; approved valid replacement restores eligibility | Worker scheduler down, rejected renewal, unrelated manual suspension remains |
| Account privacy | Authorized export/deletion receipt and correct retained references | Active booking, legal hold, adult family ownership, partial job retry |

### Every phase's definition of done

1. Owning API, persistence, indexes and migration are complete for its actual flow.
2. Authorization and request validation are enforced server-side, including relevant field restrictions.
3. Client callers, shared exports, fixtures and tests are updated together.
4. Duplicate/retry/concurrency/error behavior is tested for consequential commands.
5. Audit and user-visible event/history are consistent with the committed result.
6. Failures are observable and have a bounded recovery route; no silent local-success fallback.
7. Unavailable integrations and unresolved policy are explicitly represented.
8. Documentation describes endpoint behavior, state transitions, operational recovery and rollback implications.

## 10. Migration and deployment approach

### Client migration order

| Step | Existing surface | Replacement approach |
| --- | --- | --- |
| 1 | Health/config and auth | Keep existing health/config calls; replace local identities with server sessions |
| 2 | Catalogues/providers/patient profile | Read server DTOs; keep display components and pure formatting |
| 3 | Booking creation/detail | Server quote/reserve/create; reconcile one new booking across all clients |
| 4 | Partner/rider work | Replace generic local reducers with typed commands and event-driven refetch |
| 5 | Money/records/admin | Server-generated invoices/financial states, private record grants, privileged commands |
| 6 | Remaining demo affordances | Remove production fixtures/timers/codes/approvals; keep explicit offline/test modes only where approved |

Do not run two writable authorities for the same booking. During incremental development a screen can be entirely on an isolated demo dataset or on server data; it must not merge sample bookings into a successful server response.

### Database changes

- Use explicit, versioned, repeatable migrations and backfills with checkpoints and counts.
- Prefer expand → backfill → switch readers/writers → contract when changing deployed schemas. Keep mobile compatibility in mind before deleting old fields.
- Create unique indexes only after checking existing duplicates and resolving them deliberately. Do not let startup fail unpredictably while auto-building indexes against real data.
- Make migration validation include financial totals and entity references, not only row/document count.
- Keep irreversible data/financial transformations out of a generic application rollback. Reconcile and use approved compensating entries where rollback would invalidate external effects.
- Preserve backup/key availability before enabling destructive privacy/retention jobs.

### Production rollout

Release a category/region capability only after its provider supply, contracts, integration evidence and runbooks pass acceptance. Feature gates are server-enforced. Keep a kill switch for new bookings per service/region and safe handling of already active care; stopping new work must not silently cancel existing clinical/trip obligations.

For each release, record supported mobile versions, migration prerequisites, dependency/provider configuration, health checks, monitoring links, rollback/roll-forward instructions and a reconciliation checkpoint. Do not auto-import this repository's local demo history.

## 11. Decision register — unanswered inputs remain explicit

These questions do not block producing this development plan. Each becomes a gate only before implementing or enabling the dependent behavior. Existing sample values are not fallback answers.

| ID | Decision required | Why it matters / gate |
| --- | --- | --- |
| D01 | Approved original SOW versions, admin scope and proposed versus committed commercial features | Final completeness check; C0, C9, F5/F6 |
| D02 | Login methods per actor; login-code length; patient/partner contact-number sharing; rider provisioning model | Identity contract and uniqueness; C2 |
| D03 | Staff roles, branch delegation, MFA/step-up requirements and who may view clinical/bank details | Authorization matrix; C2-C4 |
| D04 | Family booking authority, adult consent, minor guardianship and Other-patient enrollment | Data ownership; C3 |
| D05 | Data/financial/clinical retention, deletion exceptions, exports and legal holds | Privacy workflow and storage lifecycle; C3/C9/I2 |
| D06 | Required documents/checks per organization/category/branch/person/vehicle; acceptable manual verification | Eligibility and compliance; C4/I2 |
| D07 | Approved cancellation/no-show/reschedule/late-provider/interruption rules for each service | Financial quotes and lifecycle; C5/C8 |
| D08 | Platform/patient/delivery fees, doctor-fee wording, tax bases/rates/rounding, effective dates and currency | Financial implementation; C5-C6/I3; finance/legal owner required |
| D09 | Gateway and split-settlement model, settlement eligibility/delay, chargebacks and post-transfer refunds | Money custody/external execution; I3 |
| D10 | COD categories, collection responsibility, prospective cash limit, custody receipt approval and fee offset | Workforce and ledger; C6-C8 |
| D11 | Partner-only versus platform rider pool, who pays riders, doctor home-visit app(s) | Membership, assignment and earnings; C4/C7/C8/F5 |
| D12 | Handover code issuer/holder/verifier per stage; offline authority and exceptional override | C7; cannot claim offline verification security from demo code comparison |
| D13 | Doctor modes, no-show/completion evidence, prescription signing/restriction source and follow-up rules | C8A/I4 |
| D14 | Pharmacy stock depth, partial fulfillment, substitution approval, quote audience/deadline, return rules | C8B |
| D15 | Lab cash collection, sample rejection/recollection cost, report authority/deadline and payout milestone | C8C |
| D16 | Ambulance dispatch windows, crew requirements, fare review and no-supply/escalation behavior | C8D/I4; sample timers/thresholds remain samples |
| D17 | SOS responders, phone visibility, acknowledgment/escalation policy and support promises | C8D/C9/I1/I4 |
| D18 | External providers/accounts for messages, storage, checks, payments, maps, calls and production cloud | I1-I5; explicitly deferred until after core releases |
| D19 | Translation/clinical/legal-content approvers, enabled languages and content publication policy | C9 and launch acceptance |
| D20 | Actual availability/latency/capacity objectives, hosting budget, geography and recovery targets | I5 only; no invented sizing or dates in this plan |
| D21 | Web parity/NRI scope, international payment support and browser tracking permission | C9/I3/I4 |
| D22 | Later category priorities; radiology User journey, therapy modes/duration, hearse naming | F1-F4 |
| D23 | Rental/asset/deposit/inspection, shift/package and resale liability policies | F2-F3 |
| D24 | Blood clinical review authority and Mediclaim operating/issuance authority | F4; sample clinical/legal constants are insufficient |
| D25 | Real commercial terms for subscriptions, membership, ads, incentives and attribution | F5 |
| D26 | ABHA/ABDM participation, AI use/data processor approval, wholesale/logistics suppliers | F6 |

Document each answer with owner, effective date, version, affected service/region and approval evidence. Policy decisions belong in reviewed structured settings where runtime change is appropriate; executable logic remains code-reviewed. A generic editable `Mixed` setting must not be able to bypass validation or authorization.

## 12. Concrete first implementation backlog

These are implementation tickets, ordered to make the first core release reviewable. They deliberately stop short of external-provider work.

| Order | Ticket | Done when |
| --- | --- | --- |
| 1 | Resolve exposed credential/example and secret ignores | Owner confirms rotation; repository examples are safe; secret scan active |
| 2 | Repair reproducible scripts and baseline test discrepancies | Trusted start/build path exists; User failures are resolved or explicitly explained with evidence |
| 3 | Establish transaction-capable local/test database and CI | Clean checkout can run backend integration tests without remote credentials |
| 4 | Introduce shared contract package and client error conventions | Backend, frontend and mobile consumers compile against one version |
| 5 | Implement principal/session/membership authorization | Positive/negative actor and object-scope tests pass |
| 6 | Replace rider/admin/partner demo auth boundaries | Production composition cannot enter demo identity/job fallback |
| 7 | Implement patient/beneficiary IDs and consent receipts | Self/family/other ownership and grant tests pass |
| 8 | Implement private attachment metadata/test lifecycle | Cross-patient and unsafe-file access denied; external storage still deferred |
| 9 | Implement provider/branch/service enrollment and review | Selecting a service cannot approve it; reviewer history persists |
| 10 | Implement staff/vehicle membership and eligibility | One shared eligibility rule serves listing and assignment |
| 11 | Serve four-service catalogues and offerings | Existing discovery screens consume server data with no fixture merge |
| 12 | Build one clinic booking reservation/quote slice | Concurrent slot test passes; User and Partner see the same booking |
| 13 | Add financial journal/payment-evidence fixture | Duplicate synthetic evidence has one balanced financial effect |
| 14 | Add first job/handshake and authenticated event | Authorized actors see committed changes and recover after reconnect |
| 15 | Expand to the other three core workflows and operational cases | Each C8 acceptance scenario passes across its actors |

## 13. Release evidence and outstanding risks

The current codebase is a substantial UI prototype plus a small API shell. Its strongest reusable assets are the existing user journeys, provider category/onboarding metadata, step-based rider UI, admin operational surfaces, shared components and demo-rule tests. Its weakest production boundaries are local authority, incompatible domain models, plaintext/synthetic authentication, premature workflow completion and independent financial state mutations.

The proposed backend is complete only when the relevant phase gates pass, not when every screen has a GET/POST endpoint. Prioritize correctness at the shared booking, identity, eligibility and financial boundaries; this reduces both later bugs and duplicate code.

No application code, live credentials, cloud resources, or external integrations were changed by this planning task. Live database/provider behavior, native devices, production performance and legal/clinical policy validity remain unverified. The exposed database credential and production demo-auth paths must be resolved before any real data is admitted.
