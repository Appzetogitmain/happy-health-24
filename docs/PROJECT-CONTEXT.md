# Happy Health 24: Project Context

Internal working document for the development team. Last updated 18 Dec 2026.

> **Status:** UI build started 18 Dec 2026 with the User app. Design approval by the client is still pending.

## 1. What we are building

A healthcare marketplace for India. Patients find, book and pay for doctors, medicines, lab tests, ambulances and other services. Independent providers deliver them. The client, Globalize Healthcare Private Limited (Vadodara), runs the platform as a technology intermediary.

| Product | Folder | Users | Scope document |
|---|---|---|---|
| User app | `apps/user` | Patients and families | User SOW v2.0, 21 modules |
| Partner app | `apps/partner` | 17 provider categories | Partner SOW, 20 modules |
| Rider app | `apps/rider` | Delivery riders, phlebotomists, home staff, drivers | Rider SOW, 13 modules |
| Web app | `frontend` | User, partner and rider portals; NRI users | Web SOW, 1 page |
| Admin panel | `frontend` | Client staff | [ADMIN-PANEL-SCOPE.md](ADMIN-PANEL-SCOPE.md) (our draft) |
| Backend | `backend` | All of the above | Implied by all SOWs |

## 2. Decision log

| # | Topic | Decision (18 Dec 2026) |
|---|---|---|
| 1 | Mobile | Expo (SDK 58) with TypeScript, since 24 Dec 2026. Was React Native CLI |
| 2 | Backend | Node, Express, MongoDB |
| 3 | Release 1 | Core platform plus Doctors, Pharmacy, Lab, Ambulance |
| 4 | Admin panel | We draft the scope; the client approves it before we build |
| 5 | Brand | Happy Health 24 as working name. Package names wait for the client's written confirmation |
| 6 | Build order | All UI first on sample data, then the backend |
| 7 | Languages | English plus all 22 scheduled languages at launch |
| 8 | Design | Temporary logo and palette, then design canvas approval |
| 9 | Design style | Dense and practical, like Practo, PhonePe and Paytm: compact cards, small sticky headers, one clinical teal, our own 3D service images (`docs/design/3d-images`), each in a small pale tinted box, everywhere they appear, real photos |
| 10 | Logo | Client's own logo since 21 Dec 2026: red plus, white heart, caring hand (`docs/design/logo`). App icon is the same on white. Replaces our ribbon heart (`docs/design/logo/old-ribbon-heart`) |
| 11 | Splash | Two red ribbons become the plus, the heart flows in, the hand opens; 4 seconds, approved 21 Dec 2026: light normally, dark in dark mode. Plays as a video; code shows the name and tagline so they can be translated (`docs/design/splash/plus-logo`) |
| 11b | Colours | Client palette from 22 Dec 2026: Trust Blue #176B87 primary, Aqua #55B8B0, Cloud White #F5F8FA page, Coral #FF806F offers and key actions (slate text, as white on coral is hard to read), Warm Amber #F2B65D banners, Deep Slate #263746 text. Red stays for SOS only. In `shared/theme.ts` and the design canvas |
| 12 | App ID | `com.happyhealth24.app` for now. Fixed at the first store upload, after the client confirms the brand |
| 13 | Shared code | `shared/` holds the theme, components, images and translations for all three apps |

## 3. Rules that apply everywhere

- **Beneficiary:** every booking is for Self, Family Cluster Member or Other.
- **OTP handshake:** a 4-digit in-app code confirms each handover, visit, shift or trip. Login uses a separate 6-digit code.
- **Separate accounts:** partner and rider logins are separate from personal user accounts.
- **Text format:** legal names, addresses, vehicle numbers and licence numbers are stored in ALL CAPS. Other text is sentence case.
- **Licence expiry:** reminders at 30, 15 and 7 days, then the listing is hidden until renewal is approved.
- **Refunds:** go back to the original payment source, never to a closed wallet.
- **Disputes:** raising one holds the partner's payout for that order.
- **Ratings:** always skippable.
- **Accounts:** users can delete their account and data from settings.
- **Ambulance and hearse vans** are separate services everywhere, and both are separate from government 108/112.

## 4. Shared engines

The 17 categories run on seven engines. A category is admin configuration (fields, licences, modes, OTP points) on top of an engine.

| Engine | Used by | Release 1 |
|---|---|---|
| Appointment | Doctors, lab visits, radiology, IVF, therapies, dialysis, orthotics, sleep tests | Yes |
| Order and delivery | Pharmacy, opticians, equipment purchase, hearing aids | Yes |
| Trip dispatch | Ambulance, hearse van | Yes |
| Request and quote | Pharmacy bidding, mediclaim, buy-back, blood requests | Pharmacy bidding only |
| Rental, deposit and refill | Oxygen, equipment rental, home ICU | No |
| Shift and package | Nursing, caretakers, rehab, ICU nursing, gym passes | No |
| Directory | PM-JAY, hospitals, insurers | No |

## 5. Technology

- **Apps:** Expo SDK 58 (React Native 0.88), React Navigation 7 in the User app, Expo Router in Partner and Rider, react-native-svg, lucide, AsyncStorage 2.2, i18next, Socket.IO client, Firebase messaging. Re-check versions when scaffolding.
- **Web and admin:** Vite, React 19, Tailwind 4, React Router 7.
- **Backend:** Express, Mongoose, Zod, Socket.IO with Redis, JWT, Razorpay, Firebase Admin.
- **Process:** `E:\Appzeto Projects\scrapto\docs\NATIVE-APP-PLAYBOOK.md`.

### Reuse from earlier projects

| Need | Where |
|---|---|
| GPS with the screen locked or app closed (Android) | TailCircle `Walker APP`: `WalkTrackerService.kt`, `src/services/tracker.js` |
| 4-digit start code | TailCircle `backend/src/modules/walker` |
| Video and audio calls | TailCircle `backend/src/modules/consult`, `tools/VIDEO_CALL_FEATURE.md` |
| KYC and licences | TailCircle `backend/src/modules/onboarding`, `compliance` |
| Payments, refunds, commission, disputes | TailCircle `backend/src/modules/payment`, `vendor/commission.service.js`, `admin` |
| TypeScript app structure, chat, translation scripts | Driver Finder `mobile-app/src`, `mobile-app/scripts` |

Take patterns and selected files, not whole folders.

### Do differently

- **Money:** MongoDB replica set with transactions, an append-only ledger in paise, and idempotency keys. We found no transactions in either earlier backend.
- **Health data:** its own versioned encryption key, private file storage and access logs. TailCircle derives its key from the JWT secret, so rotating that secret makes the data unreadable.
- **Shared code:** one shared folder for the UI kit, types, API client and translations, instead of a copy in each app.
- **iOS:** builds need a Mac, and background GPS needs its own iOS version.

## 6. Security baseline

- Write build config files fresh. Do not copy them from earlier projects; TailCircle's September 2026 malware sat in `vite.config.js`.
- Add the pre-commit check from that incident note.
- Use new credentials for this project. No production secrets on developer machines.
- Third-party accounts are registered in the client's company name.

## 7. Main risks

| Risk | Response |
|---|---|
| SOWs have no phases, timeline or acceptance criteria, and bar extra integration charges | Written agreement on phased delivery before building |
| Machine-translated medical and consent text | Human review before release; fall back to English if unreviewed |
| UI-first build hides backend problems | Agree the API contract before screens; run early trials for GPS, SOS, calls and offline OTP |
| SOS behaviour limited by iOS and Play Store rules | Confirm the alternative flow with the client |
| Conflicts between SOWs | [CLIENT-QUESTIONS.md](CLIENT-QUESTIONS.md) |

## 8. Steps

1. Documents (done as drafts)
2. Design canvas: all release 1 screens designed (version 3), waiting for approval: https://claude.ai/artifact/5n3JeHfjcwc4947smcgYbA
3. UI build on sample data: User app 0.1.0 covers all 21 User SOW modules on sample data (19 Dec 2026, user decided to build the 11 later modules now, without separate designs) (`apps/user/README.md`); tested by automated checks and on one Android 14 phone (dark mode, 18 Dec 2026). Not yet tested on a phone: light splash, large text, Hindi and Gujarati Home, photo picker, iPhone
4. Backend and integration
5. Test, release, then the remaining categories
