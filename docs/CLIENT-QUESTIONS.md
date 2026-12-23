# Happy Health 24: Questions for the Client

18 December 2026. For Globalize Healthcare Private Limited.

We have read all four Scope of Work documents. These points need your decision. Each has our suggestion, so you can reply with the number and "agreed" or your own answer.

## A. Needed before development starts

| # | Question | Our suggestion |
|---|---|---|
| 1 | **What is the final brand name?** The User SOW says "HappyHelp24". The Partner, Rider and Web SOWs say "Happy Health 24". App IDs cannot be changed after publishing. | Happy Health 24 for all products |
| 2 | **Can we deliver in phases?** The SOWs do not give phases or dates. | Release 1: core platform, Doctors, Pharmacy, Laboratory and Ambulance. Other services in later releases, with dates and acceptance criteria agreed for each |
| 3 | **Do you approve the Admin Panel scope?** It had no document of its own, so we drafted one. | Review and sign ADMIN-PANEL-SCOPE |
| 4 | **Do you have a logo, brand colours or designs you like?** | Without these, we will propose a temporary logo and colours |
| 5 | **Who will review translations?** Machine translation is not safe enough for medical, consent and legal text in 22 languages. | You appoint a reviewer per language. Any text not yet reviewed stays in English |

## B. Where the documents differ

| # | Question | Our suggestion |
|---|---|---|
| 6 | **Radiology** is in the Partner SOW (Module 7) and the Web SOW, but has no module in the User SOW. Should users be able to book it? | Yes, in a later release, using the laboratory booking flow |
| 7 | **Therapy consultations:** the Partner SOW lists five modes including chat. The User SOW lists four without chat. | All five |
| 8 | **Therapy home visits:** the User SOW gives 60, 90 and 120-minute slots. The Partner SOW gives 2 or 3 hours. | Let the partner choose from 60 minutes to 3 hours |
| 9 | **Capital letters:** the Partner SOW applies them to every text field. The User and Rider SOWs apply them only to legal names, addresses and licence or vehicle numbers. | Legal fields only, in all apps |
| 10 | **Phone numbers:** some sections ask for masked calling, others ask to show the direct number of staff or drivers. | Show direct numbers for ambulance, hearse van and home care staff. Use masked calling for pharmacy and lab visits |
| 11 | **Hearse van name:** the documents use Shavvahini, Sanjeevani and Subvahini. | Shavvahini in all apps. "Sanjeevani" suggests life-saving and could confuse families |

## C. How some features should work

| # | Question | Our suggestion |
|---|---|---|
| 12 | **Doctor home visits:** should a doctor use both the Partner app and the Rider app for these? | Let doctors do the full visit in the Partner app as well |
| 13 | **Medicine delivery:** will riders belong only to pharmacies, or will you also run your own riders? | Pharmacy riders first |
| 14 | **Central warehouse medicines** (1 to 2 day delivery) need wholesale partners. Are any signed up? | Add after local pharmacy ordering is live |
| 15 | **Air ambulance:** it cannot be sent instantly like a road ambulance. | Enquiry and quotation, with a call back |
| 16 | **Emergency SOS:** iPhones do not let an app send an SMS without the user's tap. A siren that overrides silent mode needs special approval from Apple. Google restricts apps from sending SMS. | Send the alert over the internet first. Without internet, open a ready-written SMS for the user to send. Apply to Apple for approval early |
| 17 | **OTP without internet:** codes must work offline, but staff must not be able to approve their own visit. | Prepare secure codes while online, and sync when the connection returns |
| 18 | **ABHA health records** need separate approval from the National Health Authority before going live. | You start the application early. We launch without it if approval is pending |

## D. For your CA and legal adviser

Please confirm these in writing. We will keep tax rates as settings so they can be changed without an app update.

| # | Question |
|---|---|
| 19 | **TDS:** the Partner SOW cites Section 194-O and the User SOW cites Section 393(1) of the Income-tax Act, 2025. Which section and rates apply to each type of partner? |
| 20 | **GST on health insurance:** the SOWs use 18%. We understand individual and family policies were exempted from 22 September 2025. What rate should each policy type show? |
| 21 | **GST and TCS:** which services are exempt, and which need TCS? |
| 22 | **Licences:** what does your company itself need to offer online medicine orders, teleconsultation and insurance? |
| 23 | **Policies:** who will supply the terms, privacy policy, refund policy and partner agreements? |

## E. Accounts to open in your company's name

- Google Play Console, Apple Developer, Google Maps
- Payment gateway that supports partner settlements
- WhatsApp Business API and SMS, including sender and template registration
- Masked calling, and verification services for bank account, PAN, GSTIN and vehicles
- Cloud hosting and domain name

Some of these need company documents and take time to approve, so please start them early.

## F. Business rules the User SOW leaves open

We removed our own placeholder values from the app. Please decide each one.

| # | Question | Our suggestion |
|---|---|---|
| 24 | **Cancelling:** until when does a patient get a full refund, and what is charged after that? | Full refund until 2 hours before, for every service |
| 25 | **Medicine delivery:** is there a delivery fee, and who sets it? | Each pharmacy sets its own fee and free-delivery amount |
| 26 | **Patients:** do they ever pay a platform fee? The SOW describes fees on the partner side only. | No fee for patients |
| 27 | **Support:** what reply times may the app promise for issues and safety reports? | Promise nothing until the support team is in place |
