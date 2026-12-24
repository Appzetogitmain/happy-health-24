# Happy Health 24: User app (Expo)

Expo (SDK 58) app for patients and families, converted from the earlier React Native CLI app. Android first; the code is iOS-ready.

- **Version:** 0.1.0, demo build with sample data and no server
- **App ID:** `com.happyhealth24.app`. Can still change until the first Play Store upload; wait for the client's written brand name
- **Design:** `docs/design/canvas-source` and the design canvas

## What works now

| Screen | Status |
|---|---|
| Splash | Red ribbons that become the plus logo, as a video, light or dark. The name and tagline are drawn in code, so the tagline can be translated. Tap to skip. Shows a still image when the phone has animations turned off |
| Language | All 23 listed. English, Hindi and Gujarati have text; the others show English and say so |
| Intro, login, code, consent, profile, permissions, quick unlock | Working, saved on the phone. Closing the app midway returns to the same step |
| Home, search, all services, addresses, health camp, help me book, family switcher, language and large-text shortcuts | Working on sample data |
| Doctors: list, profile, slots, payment, waiting room, calls, chat, home visit, clinic code, prescription, rating | Full flow on sample data |
| Medicines: shop, prescription, price quotes, generics, cart, tracking, refills | Full flow. Rx items cannot be ordered without a prescription |
| Lab tests and ambulance | Full flow, from booking to report or receipt |
| Blood bank, donors, IVF, oxygen, nursing, rehabilitation, equipment and resale, therapies, gym, optician, orthotics, sleep study, hearing aids, dialysis, home ICU | Full flow on sample data. Most share one booking flow, described in `src/data/services.ts` |
| PM-JAY and hospital directories, health insurance, Shavvahini | Working on sample lists. No real hospital or insurer is named |
| Family, SOS, Health Locker, sharing, vaccination | Working. The locker PIN is asked again after one minute away |
| Bookings, invoice, reschedule, cancel, refunds, issues, alerts, account, preferences, legal, delete account | Working. Changes are saved on the phone |

## What is simulated

| Now | Replaced by |
|---|---|
| Any 6-digit code logs in | SMS code checked by the backend |
| Doctors, shops, tests and prices in `src/data/` | Backend API |
| Bookings, cart, records and family in `src/store/demo.tsx` | Backend API. The rules in that file (refunds, GST, sharing) move to the server |
| Yellow dashed "Demo" bars move an order or visit to its next step | Real updates from partners and riders |
| Payments, calls, chat replies, live maps, saving PDFs, ABHA, AI text | Payment gateway, calling, maps and the rest of the live build |
| Locker PIN is kept unencrypted on the phone | Secure storage, with the mobile number checked before a reset |
| Fingerprint and PIN choice is only saved | Real lock, with the Health Locker |
| SOS counts down and shows sample family replies, with a warning that nobody is alerted. 108 and 112 open the real dialler | Family SOS |
| Profile is kept on the phone, not encrypted | Encrypted storage and the server |

## Theme

`shared/theme.ts` holds light, dark and high-contrast colours. Make style sheets with `themed(() => ({ ... }))` and read `colors` inside components, never in a constant outside one. Use `link`, `good` and `bad` for text, and `primary`, `green` and `red` for fills under white text.

## Scope checks

`__tests__/sow.test.tsx`, `services.test.tsx` and `modules.test.tsx` test rules written in the User SOW: the menu on every page, who a booking is for, double-tap SOS, all specialities, lab sections, the vaccination schedule and more. It also fails if a business rule the client never gave comes back.

## Folders

```text
shared/                 Used by the User, Partner and Rider apps
  theme.ts              Colours, font, sizes from the approved design
  images.ts icons.ts    3D images, photos, splash videos, line icons
  components/           Text, buttons, inputs, headers, logo
  i18n/                 Languages and translations
apps/user/
  src/screens/          Setup and Home: one file each. Other screens: one file per area, such as DoctorArea.tsx
  src/components/       Screen frame, patient and day pickers
  src/data/             Sample catalogue
  src/navigation/       routes.ts decides the first unfinished setup step
  src/store/session.tsx Saved login, consent and profile
  src/store/demo.tsx    Saved bookings, cart, records, family and their rules
  src/utils/            Phone, date and permission rules
```

Import shared code as `@shared/theme`. The path is set in `metro.config.js`, `tsconfig.json` and `jest.config.js`. App name, icon, splash colours and permissions are in `app.json`; there are no `android/` or `ios/` folders to edit.

## Translations

`shared/i18n/en.ts` is the source. `hi.ts` and `gu.ts` are first drafts that no native speaker has reviewed. The service screens use `tx('English text')`: the English sentence is the key, and they show English in every language until translations are added. Consent text is left out of both on purpose, so it stays in English until a person has checked it.

## Run and check

```bash
npm install
npm start            # then scan the QR code with Expo Go (SDK 58)
npm run check        # types, lint and tests
```

In Expo Go the app name, icon, launch screen and permission list are Expo Go's own. They are correct only in a real build.

## Build

Not set up yet for this folder. Two ways:

- **EAS Build** (Expo's cloud): `npx eas-cli build -p android`. Needs an Expo account. Upload the existing upload key with `npx eas-cli credentials` first, or Google Play will reject updates. It uploads the whole repository, so `../shared` is included.
- **Native project**: `npx expo prebuild -p android` creates `android/`, which Gradle or App Builder can build. Run `npm run pack` first if only this folder is sent: it copies `../shared` to `shared-copy/`.

To sign a downloaded `.apk` or `.aab` with the real key:

```bash
npm run sign -- "C:\path\to\build.apk"
```

## Signing key

Put `happyhealth24-upload.keystore` and `keystore.properties` in `apps/user/credentials/`, which git ignores, or point `HH_KEYS_DIR` at their folder. `npm run sign` reads them from there. Keep a backup outside this folder: every Play Store update needs this same key.
