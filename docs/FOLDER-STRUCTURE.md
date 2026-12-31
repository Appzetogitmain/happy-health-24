# Happy Health 24: Folder Structure

Proposal, 24 December 2026. `apps/partner` and `apps/rider` are built to this plan for release 1 (see `apps/README.md`); the other folders have not moved.

Stack: Expo (apps), React (web and admin), Node + Express + MongoDB (backend).

## 1. What the SOWs mean for the structure

| Requirement | Effect on the code |
|---|---|
| 17 partner categories, 11 rider categories, and Admin can add more without an app update | No folder of copied screens per category. Build a few **engines**; a category is configuration on top |
| User, Partner and Rider work on the same booking live | One contract package, used by all apps and the backend |
| Web has full parity with all three apps | Web shares contracts, API calls and translations with the apps, not screens |
| Payments, TDS/TCS, refunds, dispute holds | A separate ledger module, append-only, with transactions |
| Health records under the DPDP Act | Health data in its own module with encryption and access logs |
| Ambulance dispatch, SOS, live GPS | Realtime and background work run as separate processes |
| 4-digit OTP must work offline | One OTP module in the backend, one offline queue in the apps |

### The seven engines

| Engine | Used by |
|---|---|
| appointments | Doctors, lab visits, radiology, IVF, therapies, dialysis, orthotics, sleep tests |
| orders | Pharmacy, opticians, equipment purchase, hearing aids |
| trips | Ambulance, hearse van |
| quotes | Pharmacy bidding, Mediclaim, buy-back, blood requests |
| rentals | Oxygen, equipment rental, home ICU |
| shifts | Nursing, caretakers, rehab packages, gym passes |
| directory | PM-JAY, hospitals, insurers |

Release 1 needs appointments, orders, trips and pharmacy quotes only. Create the other folders when their release starts.

## 2. The whole project

One repository with npm workspaces.

```text
happy-health-24/
├── apps/
│   ├── user/            Expo: patients and families
│   ├── partner/         Expo: providers
│   ├── rider/           Expo: field staff and drivers
│   ├── web/             React: /user, /partner, /rider portals
│   └── admin/           React: staff panel (its own build and domain)
├── backend/             Express: REST and sockets; workers when needed
├── packages/
│   ├── contracts/       Zod schemas, types, statuses, socket event names
│   ├── api-client/      Typed API calls, used by apps and web
│   ├── i18n/            English + 22 languages
│   ├── design-tokens/   Colours, sizes, fonts
│   ├── ui-native/       Components for the three Expo apps
│   ├── ui-web/          Components for web and admin
│   ├── mobile-core/     Auth, push, uploads, offline queue, permissions
│   └── config/          Shared TypeScript, ESLint and Prettier settings
├── infra/               Docker, deploy files, database indexes and migrations
├── docs/
└── package.json
```

Rules:

- `apps/*` may import `packages/*`. Packages never import apps, and apps never import each other.
- Move code into a package only when a second app needs it.
- No spaces in folder names. Native builds and scripts break on them.
- Admin stays separate from web, so staff code is never sent to the public.

## 3. Partner app (`apps/partner`)

`app/` holds routes only (Expo Router). Each file there is a few lines that show a screen from `src/`.

```text
apps/partner/
├── app/
│   ├── _layout.tsx
│   ├── (auth)/              language, login, otp, unlock
│   ├── (onboarding)/        category, business, location, photos,
│   │                        documents, bank-tax, status
│   ├── (tabs)/              index (today), bookings, wallet, account
│   ├── bookings/[id].tsx
│   ├── consult/[id].tsx     video, audio, chat
│   └── notifications.tsx
├── src/
│   ├── features/            used by every category
│   │   ├── auth/
│   │   ├── onboarding/      KYC, licences, verification status
│   │   ├── branches/        multi-branch switcher
│   │   ├── staff/           desk staff, riders, their roles
│   │   ├── compliance/      expiry reminders, renewals
│   │   ├── wallet/          payouts, invoices, TDS/TCS certificates
│   │   ├── disputes/
│   │   ├── reviews/
│   │   └── settings/
│   ├── engines/             how a kind of work runs
│   │   ├── appointments/    slots, leave, check-in code
│   │   ├── orders/          accept, prepare, assign rider, handover
│   │   ├── trips/           requests, live fleet, history
│   │   └── quotes/          incoming request, build quote, bid
│   ├── categories/          only what is special to one category
│   │   ├── registry.ts      category → engine, fields, tabs, modes
│   │   ├── doctor/          fees, e-prescription, lab advice
│   │   ├── pharmacy/        generics, drug schedule checks
│   │   ├── laboratory/      test catalogue, sample receipt, report upload
│   │   └── ambulance/       vehicles, drivers, rate card
│   ├── components/          used only by this app
│   └── lib/                 app setup: API client, query cache, theme
├── assets/
├── __tests__/
├── app.config.ts
└── eas.json
```

## 4. Rider app (`apps/rider`)

Every job is the same thing: a list of steps (go, verify code, do the task, verify code, close). Job types differ only in the steps.

```text
apps/rider/
├── app/
│   ├── _layout.tsx
│   ├── (auth)/              language, login, otp, unlock
│   ├── (onboarding)/        link-partner, personal, selfie,
│   │                        documents, status
│   ├── (tabs)/              index (online switch), jobs, earnings, profile
│   ├── incoming/[id].tsx    full-screen request alert
│   └── jobs/[id].tsx        runs the steps of one job
├── src/
│   ├── features/
│   │   ├── auth/
│   │   ├── onboarding/
│   │   ├── duty/            online/offline, vehicle choice
│   │   ├── dispatch/        accept or reject, ringing
│   │   ├── jobs/            list, detail, step runner
│   │   ├── navigation/      map, ETA, open Google Maps
│   │   ├── cash/            COD ledger, cash limit
│   │   ├── earnings/
│   │   ├── compliance/      expiring documents, blocked state
│   │   └── chat/            masked chat and calls
│   ├── steps/               reusable job steps
│   │   ├── otp/
│   │   ├── photo-proof/
│   │   ├── checklist/
│   │   ├── barcode/
│   │   ├── vitals/
│   │   └── report-upload/
│   ├── job-types/
│   │   ├── registry.ts      job type → steps
│   │   ├── pharmacy-delivery.ts
│   │   ├── lab-collection.ts
│   │   ├── doctor-visit.ts
│   │   └── ambulance-trip.ts
│   ├── services/
│   │   ├── location/        background GPS task, batching
│   │   ├── offline/         saved jobs, waiting codes, sync
│   │   └── alerts/          notification channels, siren
│   ├── components/
│   └── lib/
├── modules/                 native code, only if Expo libraries fall short
├── assets/
├── __tests__/
├── app.config.ts
└── eas.json
```

A new doorstep category (oxygen, nursing, equipment) is one file in `job-types/`, plus a new step only if it needs one. For categories Admin creates later, the server sends the step list, and the app must already have those steps.

Background GPS does not work in Expo Go, and neither does remote push on Android. Partner and Rider need a development build from the start.

## 5. Backend (`backend`)

A **modular monolith**: one codebase split by business area. The implemented layout and module ownership rules are in [`backend/README.md`](../backend/README.md). Realtime is planned but has no active server endpoint yet; add it with its first authenticated event. Add a worker process when background jobs arrive. The map below is planned; create each folder when its first server flow arrives.

```text
backend/src/
├── entry/            http.ts, realtime.ts; worker.ts when needed
├── modules/
│   ├── identity/     auth, sessions, staff roles
│   ├── patients/     profile, family, addresses, consent
│   ├── providers/    partners, branches, riders, vehicles
│   ├── verification/ KYC, licences, expiry
│   ├── catalog/      categories, specialties, tests, prices
│   ├── bookings/     shared booking ID and status history
│   ├── appointments/  orders/  trips/  quotes/
│   ├── dispatch/     nearest rider, offer, accept
│   ├── jobs/         rider tasks and proofs
│   ├── tracking/     live location
│   ├── handshakes/   4-digit codes
│   ├── payments/     gateway, refunds
│   ├── ledger/       commission, TDS/TCS, payouts, COD
│   ├── records/      health locker, prescriptions, reports
│   ├── consult/      video, audio, chat
│   ├── sos/
│   ├── notifications/ push, SMS, WhatsApp
│   ├── support/      disputes, reviews, concierge
│   ├── content/      banners, camps, languages, legal
│   └── audit/
├── integrations/     one folder per outside service, behind an interface
├── middleware/
├── lib/              database, redis, queue, logger, errors
└── config/
```

Add only the files a module uses. For example, an order workflow may need:

```text
orders/
├── orders.routes.ts
├── orders.service.ts      business rules
├── orders.model.ts        database
└── orders.test.ts
```

### For a large user base

| Area | Choice |
|---|---|
| API | Stateless, many copies behind a load balancer |
| Sockets | Socket.IO with the Redis adapter |
| Slow work | Redis queue (BullMQ): messages, invoices, reminders, settlements |
| Live location | Latest position in Redis; save only a thinned trail to MongoDB |
| Database | Replica set, geo indexes, cursor pagination; shard when measurements call for it |
| Files | Private object storage with short-lived signed links; limit each file's size even though photo count is unlimited |
| Money | Whole paise, transactions, idempotency keys |
| Releases | `/api/v1`, and a minimum app version check |

## 6. Web and admin

```text
apps/web/src/             apps/admin/src/
├── portals/              ├── features/
│   ├── user/             │   ├── dashboard/
│   ├── partner/          │   ├── verification/
│   └── rider/            │   ├── providers/
├── features/             │   ├── catalog/
├── components/           │   ├── bookings/
├── routes/               │   ├── finance/
└── lib/                  │   ├── disputes/
                          │   ├── content/
                          │   ├── staff/
                          │   └── reports/
                          ├── components/
                          ├── routes/
                          └── lib/
```

Each portal loads only when opened.

## 7. Getting there from today

| Now | Becomes |
|---|---|
| `user apk expo/` | `apps/user` (done) |
| `user apk/` | Removed (done) |
| `shared/` | `packages/ui-native`, `design-tokens`, `i18n` |
| `frontend/` | `apps/web` (admin page moves to `apps/admin`) |
| `backend/` | Stays in place; business areas grow under `backend/src/modules` |

With workspaces, Expo finds the packages itself, so the custom Metro settings and `npm run pack` can go. Check first that App Builder or EAS can build from a workspace.

The User app keeps React Navigation. Partner and Rider start on Expo Router, which makes opening a screen from a notification easier.

## 8. Settle before building Partner and Rider

1. **Independent riders.** Rider SOW 2.2 describes independent riders, but its legal clause says every rider works for a partner. This changes onboarding and payouts.
2. **Doctor home visits.** Partner app, Rider app, or both ([question 12](CLIENT-QUESTIONS.md)).
3. **Offline codes.** The SOW asks the app to create and check codes itself, which would let staff approve their own visit ([question 17](CLIENT-QUESTIONS.md)).
4. **Stale notes.** `PROJECT-CONTEXT.md` still says React Native CLI.
