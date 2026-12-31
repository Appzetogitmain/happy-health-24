# Backend 100% Production-Readiness Plan

Prepared: 30 December 2026. Scope: `happyhealth24-backend` (`backend/`), initial four-service release (**Doctors, Retail Pharmacy, Laboratory, Ambulance**) plus cross-app client readiness.

Read alongside [BACKEND-CODEBASE-AUDIT.md](BACKEND-CODEBASE-AUDIT.md) and [BACKEND-DEVELOPMENT-PLAN.md](BACKEND-DEVELOPMENT-PLAN.md). This plan reflects the **actual current codebase** after implementing C0–C9, IDOR patches, admin bootstrap, partner rider provisioning, dev default OTP `123456`, and initial auth/Admin wiring.

> Current snapshot: **46 TypeScript source files**, **89 HTTP routes** (`68` write / `21` `GET`), **29 passing unit/HTTP tests**, **1 skipped MongoDB test**. External integrations (I1–I4), durable worker, realtime transport, field-level encryption, CI/Docker, OpenAPI, and live MongoDB concurrency tests are **not yet built**.

No delivery dates, staffing assumptions, tax/fee rates, SLA numbers, or vendor commitments are invented here. Unanswered business choices are flagged as explicit **Go-Live Gates**.

---

## Dependency Graph

```mermaid
flowchart TD
    P0[P0 Secret rotation & security baseline] --> P1[P1 Complete Read/Update/Lifecycle APIs]
    P0 --> P2[P2 Field Encryption & Branch Isolation]
    P1 --> P3[P3 Durable Worker & Realtime]
    P2 --> P3
    P1 --> P4[P4 Live MongoDB Concurrency & IDOR Tests]
    P2 --> P4
    P3 --> P5[P5 OpenAPI, CI/CD, Docker & Rate Limiting]
    P4 --> P5
    P5 --> P6[P6 I1: OTP, SMS, Email, Push & SOS Delivery]
    P5 --> P7[P7 I2: Private Storage, Scanning & KYC Checks]
    P5 --> P8[P8 I3: Payment Gateway, Webhooks & Settlements]
    P5 --> P9[P9 I4: Maps, GPS, Routing & Teleconsult Media]
    P6 --> P10[P10 Client Wiring, Load/Restore Drills & Go-Live Gate]
    P7 --> P10
    P8 --> P10
    P9 --> P10
```

---

## P0 — Immediate Security Hygiene (Blocker Before Any Real Data)

**Why:** Commit `bf9feae backend setup` still contains an exposed `mongodb+srv` URI in git history, and `development` mode uses default OTP `'123456'`.

### Tasks
1. **Rotate & revoke exposed MongoDB credential** in MongoDB Atlas (create new least-privilege DB user scoped strictly to `happyhealth24`, delete old user, confirm network IP allowlist / private endpoint).
2. **Scrub git history** of the old credential (with team coordination) using `git filter-repo` or BFG; force-push cleaned history and invalidate cached clones.
3. **Add secret scanning to CI** (`gitleaks` or equivalent) scanning diffs and full commits.
4. **Separate environments**: create distinct databases and credentials for `local`, `test` (`TEST_MONGODB_URI`), `staging`, and `production`. Never run automated tests against `MONGODB_URI`.
5. **Confirm dev OTP boundary**: verify `backend/src/modules/identity/crypto.ts` returns `'123456'` **only** when `NODE_ENV === 'development'`, and add a startup assertion/test ensuring `NODE_ENV=production` cannot enable `ALLOW_TEST_AUTH_SINK` or fixed OTP.
6. **Lock `npm audit` baseline**: run `npm audit` in `backend/`, upgrade or document any high/critical transitive advisories, and commit reproducible `package-lock.json`.

### Exit Criteria
- Old Atlas credential fails authentication.
- `git log -S "mongodb+srv"` returns zero secret-bearing commits.
- Isolated `TEST_MONGODB_URI` replica-set database is provisioned and verified.

---

## P1 — Complete Missing Read, Update & Lifecycle APIs

**Why:** Only **21 `GET` endpoints** exist today versus **68 write endpoints**. Mobile and Admin screens cannot operate end to end without full list/detail/update/exception endpoints.

All list endpoints must use **cursor pagination** (`paginationQuerySchema` + `buildCursorPage`), explicit field projections, and strict object/org/branch scoping.

### 1.1 Identity (`backend/src/modules/identity/`)
| Method & Path | Actor / Permission | Purpose |
| --- | --- | --- |
| `DELETE /api/v1/me/sessions/:sessionId` | Authenticated | Revoke a single own device session |
| `POST /api/v1/auth/password/forgot` | Public (rate-limited) | Issue single-use reset token/OTP (enumeration-resistant `202`) |
| `POST /api/v1/auth/password/reset` | Public (rate-limited) | Consume reset token/OTP, update `scrypt` hash, revoke all sessions |
| `POST /api/v1/auth/email/register` & `/login` | Patient *(gate: D02)* | Wire if `apps/user/src/screens/EmailLogin.tsx` remains in product |
| `POST /api/v1/admin/mfa/enroll` & `/verify` | Admin *(gate: D03)* | TOTP enrollment/challenge using standard RFC 6238 library |

### 1.2 Patients & Records (`backend/src/modules/patients/`, `records/`)
| Method & Path | Actor / Permission | Purpose |
| --- | --- | --- |
| `GET /api/v1/patients/:patientId` | Patient (`booking`/`records`) | Single patient detail |
| `PATCH /api/v1/patients/:patientId` | Patient owner | Update profile fields (optimistic `version` check) |
| `GET /api/v1/patients/:patientId/addresses` | Patient (`booking`) | List saved addresses |
| `PATCH/DELETE /api/v1/patients/:patientId/addresses/:addressId` | Patient (`booking`) | Edit/remove address |
| `GET /api/v1/family-invitations` | Patient | List incoming pending invitations & active links |
| `GET /api/v1/records` | Patient / Partner (active grant) | Paginated health locker list |
| `POST /api/v1/records/:recordId/publish` | Partner (authorized author) | Move draft record → `published` with timestamp |
| `POST /api/v1/records/:recordId/correct` | Partner (authorized author) | Create new version with `supersedesRecordId`, mark old `superseded` |
| `GET /api/v1/record-grants` | Patient | List active/revoked/expired grants |
| `GET /api/v1/records/:recordId/access-history` | Patient (`records`) | View `RecordAccessEvent` audit trail |
| `GET /api/v1/privacy-requests` & `GET /api/v1/admin/privacy-requests` | Patient / `privacy.manage` | Track export & deletion requests |
| `POST /api/v1/admin/privacy-requests/:id/resolve` | `privacy.manage` | Execute resumable export/anonymization or apply legal hold |

### 1.3 Providers, Catalog & Verification (`backend/src/modules/providers/`)
| Method & Path | Actor / Permission | Purpose |
| --- | --- | --- |
| `GET /api/v1/providers/orgs` | Partner | List caller's organizations & memberships |
| `GET /api/v1/providers/orgs/:orgId` | Partner (`orgMember`) | Full org detail: branches, enrollments, vehicles, docs |
| `PATCH /api/v1/providers/orgs/:orgId/branches/:branchId` | Partner (`owner`/`manager`) | Toggle `online`, update address/serviceAreas |
| `PATCH /api/v1/providers/orgs/:orgId/enrollments/:enrollmentId` | Partner (`owner`/`manager`) | Toggle `online` (cannot modify `verificationStatus`) |
| `PATCH /api/v1/providers/orgs/:orgId/offerings/:offeringId` | Partner (`owner`/`manager`) | Versioned price/availability update |
| `PATCH /api/v1/providers/orgs/:orgId/vehicles/:vehicleId` | Partner (`owner`/`manager`) | Update active status / driver assignment |
| `POST /api/v1/providers/orgs/:orgId/staff/invite` | Partner (`owner`/`manager`) | Invite manager/pharmacist/practitioner/lab_staff |
| `GET /api/v1/providers/orgs/:orgId/riders` | Partner (`owner`/`manager`) | List org riders (no passwords) |
| `GET /api/v1/admin/providers` | `providers.read` | Paginated directory with filters |
| `POST /api/v1/admin/providers/:subjectType/:subjectId/suspend` | `providers.suspend` | Suspend/restore org, branch, enrollment, or vehicle with reason |
| `PATCH /api/v1/admin/catalog/:itemId` | `catalog.manage` | Revise/deactivate master catalog item |

### 1.4 Bookings & Capacity (`backend/src/modules/bookings/`)
| Method & Path | Actor / Permission | Purpose |
| --- | --- | --- |
| `GET /api/v1/bookings` | Patient / Partner | Patient history or partner org/branch queue |
| `GET /api/v1/bookings/:bookingId` | Patient / Partner / `bookings.read` | Full detail + immutable amounts + status history |
| `POST /api/v1/providers/orgs/:orgId/capacity-windows` | Partner (`owner`/`manager`) | Create/bulk-generate schedule slots & leave blocks |
| `GET /api/v1/capacity-windows` | Public / Patient | Available non-full slots for enrollment & date range |
| `POST /api/v1/bookings/:bookingId/reschedule-quote` | Patient | Preview fee/availability impact before rescheduling |

### 1.5 Finance, COD & Settlements (`backend/src/modules/finance/`)
| Method & Path | Actor / Permission | Purpose |
| --- | --- | --- |
| `GET /api/v1/payments/:paymentAttemptId` | Payer / `finance.read` | Payment status & external ref |
| `POST /api/v1/rider/cod/:jobId/collect` | Assigned Rider | Atomic COD collection + `cod_custody` journal posting + prospective exposure guard |
| `POST /api/v1/providers/orgs/:orgId/cod/:jobId/confirm-receipt` | Partner (`owner`/`manager`) | One-time custody handover confirmation + journal entry |
| `POST /api/v1/cod/:jobId/discrepancy` | Partner / `finance.manage` | Flag cash mismatch as reconcilable case |
| `GET /api/v1/providers/orgs/:orgId/statements` | Partner (`owner`) | Ledger-derived payable, held, settled, and COD receivable totals |
| `GET /api/v1/admin/finance/obligations` | `finance.read` | Paginated payouts & COD receivables queue |
| `POST /api/v1/admin/finance/obligations/:id/release` | `finance.manage` | Release hold back to `eligible` with audit reason |
| `POST /api/v1/admin/finance/obligations/:id/schedule` | `finance.manage` | Conditional `eligible` → `scheduled` (atomic vs hold!) |
| `POST /api/v1/admin/finance/refunds/:id/settle` | `finance.manage` | Finalize refund + balanced reversal journal posting |
| `GET /api/v1/bookings/:bookingId/invoice` | Booker / Partner / `finance.read` | Immutable invoice/credit-note metadata (minor units + numbering sequence) |

### 1.6 Jobs, Handshakes & Notifications (`backend/src/modules/jobs/`)
| Method & Path | Actor / Permission | Purpose |
| --- | --- | --- |
| `GET /api/v1/rider/jobs` | Rider | Active offers, assigned, and completed jobs |
| `GET /api/v1/jobs/:jobId` | Assigned Rider / Org Partner / `bookings.read` | Job detail + typed stage evidence |
| `POST /api/v1/rider/jobs/:jobId/decline` | Assigned Rider | Decline offer with reason |
| `POST /api/v1/jobs/:jobId/evidence` | Assigned Rider / Org Partner | Append typed evidence (`checklist`, `barcode`, `photo`, `vitals`, `cash`) |
| `POST /api/v1/providers/orgs/:orgId/jobs/:jobId/reassign` | Partner (`owner`/`manager`) | Bump `assignmentVersion`, invalidate old handshakes, revoke old worker room |
| `POST /api/v1/notifications/:id/read` | Recipient | Mark inbox item read |

### 1.7 Four Service Workflows (`backend/src/modules/services/`)
| Service | Missing Endpoints |
| --- | --- |
| **Doctors (C8A)** | `GET /appointments`, `GET /appointments/:id`, `POST /appointments/:id/reviews` (one rating per completed booking), `POST /reviews/:id/reply` |
| **Pharmacy (C8B)** | `GET /pharmacy/orders`, `GET /pharmacy/quotes`, `POST /pharmacy/quote-requests`, `POST /pharmacy/quotes`, `POST /pharmacy/orders/:id/rx-review` (`approved`/`rejected`/`clarification_requested`), `POST /pharmacy/orders/:id/substitute` + patient approval endpoint, stock release on cancellation/return, refill reminders |
| **Laboratory (C8C)** | `GET /lab/orders`, `GET /lab/orders/:id/specimens`, `POST /lab/orders/:id/recollection` (linked child order keeping history), report supersession |
| **Ambulance & SOS (C8D)** | `GET /trips`, `GET /trips/:id`, `POST /trips/:id/location` & `GET /trips/:id/location`, `POST /admin/trips/:id/fare-review`, `POST /admin/trips/:id/reassign`, `GET /sos`, `POST /sos/:id/mark-safe`, `POST /sos/:id/close`, `POST /admin/sos/:id/escalate` |

### 1.8 Ops, Content & Exports (`backend/src/modules/ops/`)
| Method & Path | Actor / Permission | Purpose |
| --- | --- | --- |
| `GET /api/v1/cases` & `GET /api/v1/admin/cases` | Owner / `support.read` | List support, dispute, and concierge cases |
| `POST /api/v1/admin/cases/:id/assign` | `support.manage` | Assign case ownership |
| `GET /api/v1/camps`, `POST /api/v1/admin/camps` | Public / `content.manage` | List/create health camps |
| `POST /api/v1/camps/:campId/registrations/:regId/cancel` | Patient | Atomic decrement + promote earliest waitlisted registration |
| `GET /api/v1/admin/policies/:kind` | `settings.manage` / `finance.read` | View pricing, cancellation, and COD policy versions |
| `GET /api/v1/admin/content` | `content.read` | List draft/published content & legal versions |
| `POST /api/v1/admin/reports/exports` & `GET /api/v1/admin/reports/exports/:id` | `reports.export` | Async CSV/Excel export job using `escapeCsvCell` + authorized download |

### Exit Criteria for P1
- Every core User, Partner, Rider, and Admin screen has a real read + write endpoint.
- Every new route validates input with `validate(...)`, uses `requireAuth` + object/org/branch authz, and has a negative 401/403 test.

---

## P2 — Field-Level Encryption, Branch Isolation & Security Hardening

### Tasks
1. **Envelope field-level encryption** (`backend/src/shared/encryption.ts`):
   - Use Node built-in `crypto.createCipheriv('aes-256-gcm', key, iv)` with versioned key envelope (`v1:<iv>:<tag>:<ciphertext>`).
   - Enforce `HEALTH_DATA_ENCRYPTION_KEY` (32-byte base64/hex, separate from `JWT_SECRET` / `OTP_HASH_SECRET`) at startup when `NODE_ENV === 'production'`.
   - Encrypt at rest: `HealthRecord.clinicalNote`, `PatientProfile.dob`, `PatientProfile.contactPhone`, `DocumentSubmission.documentNumber`, bank-detail fields when added.
   - Support multi-key decryption map (`HEALTH_DATA_ENCRYPTION_KEYS_PREVIOUS`) for zero-downtime key rotation.
2. **Enforce `branchIds` scoping** in `assertOrgMember` (`backend/src/modules/identity/auth.middleware.ts`):
   - When `membership.role !== 'owner'` and `membership.branchIds.length > 0`, reject access to bookings/orders/offerings/vehicles outside those branches (`403 FORBIDDEN`).
3. **Proxy trust & HTTP hardening** (`backend/src/app.ts`):
   - Add configurable `TRUST_PROXY` env var (e.g. `1` behind NGINX/ALB) so `req.ip` is real client IP for rate limiting and audit context.
   - Enforce strict JSON body size limit per route (keep default `1mb`; smaller on auth routes).
   - Add strict CSRF origin check for cookie-authenticated mutations: reject missing `Origin` **and** disallowed `Origin` when `transport === 'cookie'` and `NODE_ENV === 'production'` (plus `Referer` fallback check where needed).
   - Add security headers verification (`helmet` HSTS in prod, `frameguard`, `noSniff`).
4. **Input & query safety audit**:
   - Ensure every cursor query validates `objectIdSchema` before `$lt: query.cursor` (prevents CastError surprises).
   - Ensure no route leaks stack traces, DB index names, or other tenants' IDs.
5. **Distributed Rate Limiting** (with Redis in P5, or MongoDB/memory interface now):
   - Abstract `RateLimitStore` interface so single-instance dev stays zero-dep while production plugs in Redis sliding/fixed window.
   - Tighter per-destination + per-IP limits on `/auth/challenges`, `/auth/sessions/*`, `/auth/password/*`, `/handshakes/*/verify`.

### Exit Criteria
- Sensitive clinical/KYC fields stored in MongoDB are unreadable ciphertext without `HEALTH_DATA_ENCRYPTION_KEY`.
- Key rotation test decrypts `v1` records after promoting `v2` key.
- Branch manager of Branch A receives `403` when reading/modifying Branch B data.

---

## P3 — Durable Background Worker & Authenticated Realtime

### Tasks
1. **Durable worker process** (`backend/src/entry/worker.ts`, `"worker": "node dist/entry/worker.js"`):
   - Separate process using the same codebase & Docker image.
   - Lease-based claim loop on `outbox_events` (`status: 'pending' -> 'processing'`, `lockedAt`, visibility timeout recovery for crashed workers, exponential backoff with jitter, dead-letter status `'failed'` after max attempts).
   - Scheduled idempotent tasks (rebuilt from authoritative DB records, never in-memory timers):
     - Expire stale `BookingQuote`s and `PharmacyQuote`s.
     - Expire unanswered `Job` offers & escalate `AmbulanceTrip`s with no acceptance.
     - Mark expired `RecordGrant`s (note: live reads already check `expiresAt > now()`).
     - Enqueue **30 / 15 / 7-day** licence, fitness, and insurance expiry notifications into `notification_inbox` + I1 notification queue.
     - Run async CSV/Excel export jobs and retention/cleanup jobs.
     - Periodic reconciliation check posting alerts when `discrepancyMinor !== 0`.
   - Graceful shutdown: stop claiming new tasks, finish in-flight batch within deadline, disconnect DB cleanly.
2. **Worker admin recovery endpoints**:
   - `GET /api/v1/admin/outbox/failed` (`settings.manage`)
   - `POST /api/v1/admin/outbox/:eventId/retry` (`settings.manage`, audited)
3. **Authenticated Realtime (`backend/src/realtime/socket.ts`)**:
   - Install `socket.io` (and `@socket.io/redis-adapter` before multi-instance deploy).
   - Authenticate socket handshake using the exact same opaque session token (Bearer or HttpOnly cookie) and live `Account` check.
   - Rooms strictly scoped and authorized on join: `booking:<id>`, `job:<id>`, `org:<id>`, `sos:<id>`.
   - Emit events **only after MongoDB transaction commit** via the outbox worker (never inside a request transaction).
   - Immediately disconnect/evict sockets on session logout, account deactivation, or job reassignment.
   - Clients recover missed events on reconnect by fetching authoritative snapshot + cursor (`GET /bookings/:id`, `GET /jobs/:id`).

### Exit Criteria
- Killing and restarting the worker mid-batch loses zero events and creates zero duplicate side effects.
- Unauthorized socket room join is rejected; deactivated user's active socket is disconnected immediately.

---

## P4 — Live MongoDB Replica-Set Concurrency & Security Test Suite

**Why:** Today `29/29` passing tests are unit/HTTP-401 tests. Production sign-off requires **real MongoDB transaction and race tests** against an isolated replica set (`TEST_MONGODB_URI`).

### Required Automated Integration Suites (`backend/test/integration/`)
1. **Identity & RBAC**: OTP replay, wrong-code lockout after 5 attempts, resend cooldown, same phone across `patient`/`partner`, session rotation, logout-all, immediate deactivation revoking active sessions, CSRF origin rejection, branch-scope denial.
2. **Patients & Records**: adult payer denied `records` scope, minor guardian required, `"Other"` patient cannot be linked into family, expired `RecordGrant` blocked even before sweep, `RecordAccessEvent` recorded on read, visit-scoped grant closed on appointment completion.
3. **Providers & Eligibility**: draft enrollment never auto-approves, expired licence blocked even with worker stopped, rejected resubmission preserves history, cross-org document/vehicle submission denied.
4. **Booking Concurrency**: 10 parallel requests for the **final unit** of a `CapacityWindow` → **1 succeeds (`201`), 9 conflict (`409`)**, `reservedUnits === maxUnits`. Failed reschedule preserves original slot. Idempotent retry returns original booking.
5. **Finance Concurrency & Invariants**:
   - Duplicate `test_fixture` capture produces **1 `JournalEntry`**, balanced debits === credits.
   - 5 parallel partial refunds totaling more than captured amount → excess rejected (`409`).
   - Parallel dispute hold vs payout schedule → exactly one wins, never both.
   - Prospective COD exposure blocks assignment exceeding limit.
   - Reconciliation reports `discrepancyMinor === 0`.
6. **Service Concurrency & Invariants**:
   - Pharmacy: 5 parallel orders competing for limited stock → never oversells (`quantityReserved <= quantityOnHand`).
   - Pharmacy quote: 2 parallel accepts → 1 winner, alternatives `rejected`.
   - Pharmacy `picked_up` leaves booking `confirmed` and obligation `not_eligible`; `delivered` completes both.
   - Lab: duplicate barcode in same org rejected (`409`); `collected`/`received_at_lab` leave obligation `not_eligible`; `report_published` flips it `eligible`.
   - Ambulance: 3 riders race `accept` → 1 winner; `boarded` does not complete trip; unpaid emergency trip still dispatches and runs.
   - Handshake: wrong stage/assignmentVersion fails; verifier response never contains expected code.
   - Health camp: parallel registrations on last seat → 1 `registered`, rest `waitlisted`.
7. **Admin IDOR Sweep**: verify every single route in `ops`, `finance`, `providers`, `jobs`, `services` rejects wrong role, wrong org, wrong patient, and unauthenticated requests.

### Exit Criteria
- All integration suites pass deterministically on a clean replica-set MongoDB in CI (`npm run test:integration`).
- Code coverage tracked on `modules/` business logic.

---

## P5 — OpenAPI Contract, CI/CD, Docker & Production Runtime

### Tasks
1. **OpenAPI 3.1 Specification** (`backend/openapi.yaml` or generated via Zod-to-OpenAPI):
   - Document every route, auth transport (cookie/bearer), request/response schema, error codes (`VALIDATION_FAILED`, `CONFLICT`, `STALE_VERSION`, `NOT_CONFIGURED`, etc.), and pagination contract.
   - Validate responses against spec in contract tests.
2. **Containerization**:
   - Multi-stage `backend/Dockerfile` (Node 22 LTS alpine, non-root `node` user, compiled `dist/`, no devDependencies, `HEALTHCHECK` against `/api/v1/health/ready`).
   - `docker-compose.yml` for local full stack: MongoDB replica set (`rs0`), Redis, API, and Worker (using safe non-prod env defaults).
3. **CI Pipeline** (`.github/workflows/backend-ci.yml`):
   - Trigger on PR & main branch.
   - Steps: `gitleaks` secret scan → `npm ci` → `typecheck` → `build` → unit tests → spin up MongoDB replica set + Redis service containers → run `npm run migrate` → `test:integration` → `docker build` check → `npm audit --omit=dev`.
4. **Redis Integration**:
   - Shared rate limiter store (`auth` + general API limits).
   - Socket.IO Redis adapter for multi-instance fan-out.
   - Optional short-TTL cache only for public `/catalog` and `/platform/config` (never cache money, holds, COD, clinical grants, or eligibility!).
5. **Observability**:
   - Prometheus metrics endpoint (`/metrics` on internal port only — never publicly exposed): request latency histogram, error counts by code, DB pool stats, outbox queue lag, failed outbox count, payment unknown count.
   - Error tracking (Sentry or OTel exporter, PII/clinical fields scrubbed before leaving process).
   - Structured JSON log fields: `ts`, `level`, `requestId`, `method`, `path`, `status`, `durationMs`, `accountId` (hashed or ID only), `actorContext`.
6. **Environment & Boot Checklist**:
   - Production fails startup if missing: `MONGODB_URI`, `CORS_ORIGIN`, `OTP_HASH_SECRET` (≥32 chars), `HEALTH_DATA_ENCRYPTION_KEY`, `REDIS_URL` (when enabled), `ALLOW_TEST_AUTH_SINK=false`, plus enabled I1–I4 provider credentials.
   - Graceful HTTP + Socket.IO + Worker shutdown draining in-flight requests within LB termination grace period.

### Exit Criteria
- Clean checkout runs CI green end to end including MongoDB replica-set integration tests.
- Container runs non-root, passes readiness probe, and handles `SIGTERM` cleanly without dropping requests.

---

## P6 — I1: Real Messaging, OTP, Email, Push & SOS Delivery

**Gate:** User selects SMS/DLT (India), Email, WhatsApp, and Push (FCM/APNs) accounts + approved message templates.

### Tasks
1. Implement `OtpDeliveryAdapter` for the selected SMS/WhatsApp provider; **remove `'123456'` dev shortcut** from live configs.
2. Add `DeviceToken` model + `POST /api/v1/me/devices` & `DELETE /api/v1/me/devices/:id` (revoke on logout/deactivation).
3. Add `DeliveryAttempt` ledger (`queued`, `provider_accepted`, `delivered`, `failed`, `dead_letter`) driven by `entry/worker.ts`.
4. Wire verified provider delivery webhooks (signature-checked, idempotent).
5. Redact clinical text from push/SMS previews (send safe deep-link ID only).
6. SOS delivery: track per-recipient external dispatch status independently from `acknowledgedAt` — never mark acknowledged from a push receipt.
7. Respect user notification preferences and stop obsolete reminders after booking cancellation.

### Exit Criteria
- Real test phone receives 6-digit OTP and verifies cleanly.
- Failed delivery stays observable and never logs the user in.
- Test SOS sends real push/SMS and accurately reflects delivered vs acknowledged.

---

## P7 — I2: Private Object Storage, Malware Scanning & External KYC

**Gate:** User selects object storage (S3/R2/GCS), KMS/key strategy, scanning service, and KYC verification provider(s).

### Tasks
1. Connect `POST /api/v1/attachments/intents` to short-lived presigned **PUT** URLs with strict size, MIME, magic-byte validation, and tenant-scoped object keys.
2. Completion webhook/endpoint moves `upload_pending` → `uploaded` → `scan_pending` → virus scan (`clean` → `available`, infected → `rejected` + quarantine/delete).
3. Authorized download endpoint (`GET /api/v1/attachments/:id/download`) checks live patient/grant/KYC authorization and issues short-lived presigned **GET** URL (never public URLs!).
4. Background orphan-object cleanup and DB↔bucket reconciliation.
5. Integrate external checks for PAN, GSTIN, drug licence, medical council registration, vehicle RC/fitness/insurance, and bank penny-drop — storing raw provider ref, timestamp, and honest `passed`/`failed`/`unavailable` states.
6. Bank-detail change workflow: versioned record + step-up OTP + re-verification + finance review before future payouts route there.
7. Real PDF generation for invoices/receipts/credit notes (and qualified signing only if legally required).

### Exit Criteria
- Cross-tenant and expired-grant downloads fail with `403`.
- EICAR test file stays quarantined and unreadable.
- Provider outage leaves verification `unavailable`, never `approved`.

---

## P8 — I3: Payment Gateway, Webhooks, Refunds & Partner Settlements

**Gate:** User confirms gateway (e.g. Razorpay Route / Stripe), merchant account eligibility, fee/tax/GST rules, settlement delay, and chargeback policy.

### Tasks
1. Connect `POST /api/v1/payments/intents` to create real gateway orders from server-calculated minor-unit totals; **disable `test_fixture` unconditionally in production** (already enforced).
2. Add dedicated raw-body webhook route (`POST /api/v1/webhooks/payments/<provider>`) **before** `express.json()`, verifying HMAC signature using official SDK / timing-safe check.
3. Persist every webhook in durable `webhook_inbox` with unique `(provider, eventId)`; return `200` only after durable commit; process asynchronously in `entry/worker.ts`.
4. Handle duplicate, out-of-order, delayed capture, expired-hold capture (auto-refund/rebook review queue — never overbook!), and unknown timeout reconciliation.
5. Connect refund settlement (`RefundRequest`), linked-account split transfers, payout holds/releases, reversals, and chargeback cases to real gateway APIs.
6. Build daily gateway settlement report import & reconciliation job flagging any mismatch against `JournalEntry`.
7. Remove generic "mark paid" paths — only verified gateway evidence or audited COD receipt moves financial state.

### Exit Criteria
- Sandbox capture, failure, duplicate webhook, out-of-order webhook, partial refund, hold-then-release, and transfer all reconcile to exact `0` paise discrepancy.

---

## P9 — I4: Maps, Live Location, Routing & Teleconsultation Media

**Gate:** User selects maps/routing provider, video/audio/chat provider, and masked-calling policy.

### Tasks
1. Geocoding & route-ETA adapter; keep estimated distance/fare separate from final measured fare evidence.
2. Throttled, authenticated driver location ingestion (`POST /trips/:id/location`) validated against active `driverAccountId`, freshness/accuracy bounds, persisted latest state in Redis (or bounded collection), broadcast via Socket.IO room.
3. Enforce server-side `webLiveTrackingEnabled` flag on browser tracking endpoints.
4. Consultation room creation & short-lived participant tokens (WebRTC/LiveKit/Agora/Twilio) scoped strictly to appointment participants (`practitionerAccountId` + patient/authorized delegate); recording off unless explicit consent workflow exists.
5. In-app consultation chat persistence + attachment grant linkage + moderation.
6. Masked/direct calling adapter per approved category policy.

### Exit Criteria
- Reassigned/logged-out rider cannot push or read trip location.
- Non-participant cannot obtain a teleconsultation token.
- Stale GPS (> threshold) is explicitly flagged `stale`, not shown as live.

---

## P10 — Client Completion, Load/Recovery Drills & Production Go-Live Gate

### Tasks
1. **Complete C10 client wiring**:
   - Wire remaining `apps/user`, `apps/partner`, `apps/rider` domain screens and remaining Admin pages (`Finance`, `Disputes`, `Content`, `Settings/Reports`, detail pages) to P1–P9 APIs.
   - Remove plaintext `loginPassword` UI from `apps/partner/src/features/staff/screens.tsx` (use `POST /providers/orgs/:orgId/riders`).
   - Remove all fallback/demo data from production build bundles.
2. **Production infrastructure & backups** (IaC / Terraform or managed config):
   - Private VPC/network for MongoDB replica set & Redis, TLS termination, WAF, least-privilege IAM, secret manager (no `.env` files on servers).
   - Automated MongoDB continuous/scheduled backups + **tested point-in-time restore drill** including decryption of `HEALTH_DATA_ENCRYPTION_KEY`-encrypted records and private storage objects.
3. **Load & soak testing** (k6 / Artillery) once user supplies target traffic worksheet:
   - Peak discovery/listing reads
   - Concurrent booking contention on hot slots
   - Payment webhook burst & outbox worker drain
   - Location ingestion + Socket.IO fan-out
   - Measure p95/p99 latency, error rate, DB pool saturation, worker lag.
4. **Operational runbooks & alerts**:
   - Stuck `unknown` payments, failed refunds, `discrepancyMinor !== 0`, failed outbox events, expired compliance still listed, no-ambulance-supply escalation, overdue lab reports, SOS unacknowledged, backup failure.
   - Server-enforced kill switch per category/region (pauses new bookings without breaking active care).
5. **Migration & rollback rehearsal**:
   - Run `npm run migrate` + `npm run bootstrap:admin` + policy seeding (`PricingPolicy`, `CancellationPolicy`, `CodPolicy`, legal docs) on staging.
   - Verify old mobile app version compatibility before deploying breaking changes.

---

## Go-Live Decisions Required From Owner (Cannot Be Guessed)

| ID | Decision | Blocks |
| --- | --- | --- |
| G01 | Rotate old MongoDB URI & approve history scrub | P0 |
| G02 | Approved `PricingPolicy`, `CancellationPolicy`, `CodPolicy`, tax/GST & invoice numbering | P1, P8, Launch |
| G03 | SMS/DLT, Email, WhatsApp & FCM push providers + templates | P6 |
| G04 | Object storage, KMS, antivirus scan & KYC verification providers | P7 |
| G05 | Payment gateway, marketplace/split-settlement model & refund/chargeback policy | P8 |
| G06 | Maps/routing, video/audio/chat & masked-calling providers | P9 |
| G07 | Hosting platform, region (data residency), HA/backup retention & RPO/RTO targets | P5, P10 |
| G08 | Target concurrent users, peak bookings/sec, location ping interval & SLA goals | P10 load test |
| G09 | Legal/clinical sign-off on terms, privacy policy, consent text, retention/deletion policy & SOS disclaimers | Launch |
| G10 | Email/password login for `apps/user` & MFA requirement for Admin staff | P1.1 |

---

## Final Production Go / No-Go Checklist

- [ ] Exposed DB credential rotated and scrubbed from git history; `gitleaks` active in CI
- [ ] All P1 missing read/update/lifecycle APIs implemented and verified
- [ ] Field-level encryption enabled with tested key rotation; branch-scope isolation enforced
- [ ] `entry/worker.ts` running with lease recovery, retries, expiry sweeps, and failed-event queue
- [ ] Socket.IO realtime live with Redis adapter and instant eviction on revocation
- [ ] `trust proxy` + Redis rate limiting active
- [ ] Live MongoDB replica-set concurrency, transaction, and IDOR suites passing in CI
- [ ] OpenAPI spec, Dockerfile (non-root), CI/CD pipeline, metrics, alerts, and runbooks in place
- [ ] I1 (OTP/push/SOS), I2 (private files/scan/KYC), I3 (payments/webhooks/settlements), I4 (maps/GPS/teleconsult) verified in sandbox/staging
- [ ] Approved policies (`PricingPolicy`, `CancellationPolicy`, `CodPolicy`, legal docs) seeded; zero `501 NOT_CONFIGURED` on launch paths
- [ ] Dev OTP `'123456'` and `test_fixture` capture verified disabled/rejected in production
- [ ] Backup & restore drill completed (including encrypted fields + private files + ledger balance)
- [ ] Load/soak tests pass agreed targets
- [ ] All launch-scope client apps (`user`, `partner`, `rider`, `admin`) run against production API with zero local demo fallback
