# Happy Health 24: User app

React Native CLI app for patients and families. Android first; the code is iOS-ready, but an iOS build needs a Mac.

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
user apk/
  src/screens/          Setup and Home: one file each. Other screens: one file per area, such as DoctorArea.tsx
  src/components/       Screen frame, patient and day pickers
  src/data/             Sample catalogue
  src/navigation/       routes.ts decides the first unfinished setup step
  src/store/session.tsx Saved login, consent and profile
  src/store/demo.tsx    Saved bookings, cart, records, family and their rules
  src/utils/            Phone, date and permission rules
```

Import shared code as `@shared/theme`. The path is set in `metro.config.js`, `tsconfig.json` and `jest.config.js`.

## Translations

`shared/i18n/en.ts` is the source. `hi.ts` and `gu.ts` are first drafts that no native speaker has reviewed. The service screens use `tx('English text')`: the English sentence is the key, and they show English in every language until translations are added. Consent text is left out of both on purpose, so it stays in English until a person has checked it.

## Run and check

```bash
npm install
npm start            # Metro
npm run android      # phone by USB, or an emulator
npm run check        # types, lint and tests
```

## Build with App Builder

All builds are made in App Builder, on the team server. App Builder sends only this folder, so first copy the shared code into it:

```bash
npm run pack         # ../shared -> shared-copy, before every build
```

Then start a release build of **Happy Health 24 User** in App Builder. Never edit `shared-copy`: it is replaced each time.

Download the finished build, then sign it with the real key:

```bash
npm run sign -- "C:\Users\<you>\Downloads\App Builder\<file>.apk"     # or .aab
```

The result is in `release/`, ending in `-signed`. Only that file goes to testers or Google Play. A plain App Builder download carries a temporary signature unless the key is also chosen in App Builder. The script stops if the result does not carry the real key (SHA-256 `102387e7…4230045`).

## Only if App Builder is not available: build on Windows

The project path has spaces and is long, which native builds handle badly. Map a short drive first (it is lost on restart):

```powershell
subst U: "E:\Appzeto Projects\Happy Health 24\user apk"
$env:JAVA_HOME = "C:\Program Files\Microsoft\jdk-17.0.13.11-hotspot"
cd U:\android
.\gradlew.bat assembleRelease "-PreactNativeArchitectures=arm64-v8a,armeabi-v7a,x86_64"
```

Remove the drive afterwards with `cd C:\` and `subst U: /D`. While it exists, Windows keeps this folder open and it cannot be renamed or moved.

Output: `android/app/build/outputs/apk/release/app-release.apk`. Drop `x86_64` for a smaller phone-only file. For the Play Store use `bundleRelease`.

## Signing key: back this up

- `android/app/happyhealth24-upload.keystore`
- `android/keystore.properties` (the passwords)

Both are ignored by git. Copy both somewhere safe outside this folder: every Play Store update needs this same key. A release build stops if the properties file is missing.
