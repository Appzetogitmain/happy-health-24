# Backend layout

Modular monolith on Express 5, Mongoose 9, TypeScript, and Zod. All business modules for the initial four-service release (**Doctors, Retail Pharmacy, Laboratory, Ambulance**) are implemented under `src/modules/` with external integrations (I1–I5) explicitly deferred.

```text
src/
  app.ts                    Express app, security headers, request IDs, routes
  entry/http.ts             HTTP lifecycle, graceful shutdown, non-prod OTP sink gate
  config/                   Zod env validation, MongoDB connection + transaction helper
  db/migrations.ts          Explicit recorded index migrations (`npm run migrate`)
  middleware/               Request context/redaction, validation, structured error codes
  shared/                   Canonical contracts, clock, append-only audit & outbox
  modules/
    system/                 GET /api/v1/health, /api/v1/health/ready
    platform/               GET /api/v1/platform/config (safe allowlisted capabilities)
    identity/               6-digit OTP (patient/partner), scrypt creds (rider/admin), opaque MongoDB sessions, RBAC
    patients/               Self/family/other profiles, scoped invitations, append-only consents, privacy requests
    records/                Attachment upload-intent metadata, health records, live-expiry grants, access audit
    providers/              Orgs, branches, enrollments (draft by default), KYC review, unified eligibility, catalog/offerings
    bookings/               Versioned pricing/cancellation policies, atomic capacity slots, quotes, bookings, reschedule
    finance/                Balanced minor-unit journal, payment attempts, test fixture capture, refund reservation, COD policy, holds
    jobs/                   Partner-owned rider job offers, 4-digit stage handshakes, notification inbox, admin event replay
    services/               C8A Appointments (5 modes), C8B Pharmacy (atomic stock reserve + quotes), C8C Lab (report-gated), C8D Ambulance & SOS
    ops/                    Support/disputes (atomic hold), audit/verification/booking queues, live reports, reconciliation, content versions, camps
```

## Commands

```bash
npm run dev       # watch server
npm run build     # compile TypeScript to dist/
npm run migrate          # apply recorded schema/index migrations (requires MONGODB_URI)
npm run bootstrap:admin  # create first super_admin from BOOTSTRAP_ADMIN_EMAIL & BOOTSTRAP_ADMIN_PASSWORD
npm test                 # build + run unit/HTTP tests (DB lifecycle test runs only when TEST_MONGODB_URI is set)
```

## Explicit non-production / deferred boundaries

- **Exposed credential rotation**: the remote MongoDB URI previously committed in `.env.example` was sanitized; the owner must still rotate/revoke that credential and audit git history.
- **Unconfigured external integrations (I1–I4)**: In `development`, `entry/http.ts` enables the non-production OTP sink and uses default OTP `123456` (still HMAC-hashed, expiring, and single-use). In `production`, random CSPRNG codes are generated and OTP delivery returns `501 NOT_CONFIGURED` until I1. Payments return `unconfigured` in production (`test_fixture` capture rejected in production). File storage/scanning, maps/GPS, teleconsult media, and push/SMS SOS delivery are not wired yet.
- **Unconfigured business policies**: missing `PricingPolicy`, `CancellationPolicy`, or `CodPolicy` returns `501 NOT_CONFIGURED` rather than falling back to hardcoded sample numbers.
- **Client wiring (C10)**: `frontend/src/lib/api.ts` was updated for structured errors and header merging. Mobile apps (`apps/user`, `apps/partner`, `apps/rider`) and Admin UI still use local demo stores/fallbacks and must be migrated to these endpoints before launch.
