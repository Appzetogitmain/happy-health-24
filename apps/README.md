# Partner and Rider apps

Expo (SDK 58) with Expo Router. Release 1 screens on sample data; there is no server yet.

```bash
cd apps/partner        # or apps/rider
npm install
npm start              # scan with Expo Go (SDK 58)
npm run check          # types and tests
```

Shared with the User app: `../shared`. Shared by these two only: `../packages/mobile-core` (login, code check, document upload, saved state).

## Built

| Partner | Rider |
|---|---|
| Onboarding: language, login, category, business, bank, licences, approval | Onboarding: language, login, partner code, details, documents, approval |
| Doctor, pharmacy, laboratory and ambulance bookings | Medicine delivery, sample collection, home visit and ambulance jobs |
| Prices, staff, licence expiry, wallet with fees and taxes | Online switch, vehicle, code checks, proofs, cash limit, earnings |

## Not built yet

- **Partner:** 30-day schedule and leave, map pin, branches, documents per vehicle and per staff member, invoices, reviews, notifications, PIN or fingerprint unlock.
- **Rider:** live GPS, push alerts and ringing, offline queue, chat and calls, PIN or fingerprint unlock. GPS and push need a development build, not Expo Go.
- **Both:** translations. Screens are written with `tx('English text')` and show English in every language.

## Demo only

Any 6-digit login code works, 4-digit codes are shown on screen, licences are approved by a button, and fee and tax rates are samples.

## Assumed until the client decides

Every rider joins through a partner code (no independent riders), and doctors do home visits from the Rider app as well as the Partner app.
