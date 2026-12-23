# Happy Health 24: Screen Map (Release 1)

> 19 Dec 2026: the **User app** now has screens for all 21 User SOW modules on sample data. Rows marked "Later" in section 7 still describe when the Partner, Rider, admin and live parts follow.

Internal working document. Last updated 18 Dec 2026.

Release 1 is the core platform plus Doctors, Pharmacy, Lab and Ambulance. Items marked **(Q#)** depend on an answer in [CLIENT-QUESTIONS.md](CLIENT-QUESTIONS.md).

## 1. User app

Bottom tabs: Home, My Bookings, Health Locker, Notifications, Account.

| Area | Screens |
|---|---|
| Onboarding | Splash · Language · Intro · Login (mobile or email) · OTP · Consent · Profile · Permissions · Biometric setup |
| Home | Home · Address picker · Search and voice search · All services · Banner and health camp detail · Camp registration · Help Me Book (photo or voice note) · Concierge cart review |
| Doctors | Four pillars · Specialties · Doctor list and filters · Doctor profile · Mode and slot · Patient, symptoms and reports · Checkout · Waiting room · Video call · Audio call · Chat · Home visit tracking · Clinic check-in code · Prescription · Rating |
| Pharmacy | Pharmacy home · Pharmacy list and profile · Upload prescription · Choose one shop or request quotes · Quotes comparison · Generic alternatives · Cart · Checkout · Delivery tracking · Delivery code · Refill reminders |
| Lab | Lab home with expandable sections · Test and package search · Test detail · Lab profile · Home or centre · Slot · Patient · Checkout · Phlebotomist tracking · Collection code · Report |
| Ambulance | 108/112 notice · Vehicle type · Pickup and drop · Patient need · Fare estimate · Operator and vehicle documents · Finding vehicle · Live trip · Pickup and drop codes · Receipt · Air ambulance enquiry (Q15) |
| SOS and family | Family cluster · Add or invite member · Accept invite · SOS countdown · SOS active · Incoming SOS alert · Mark safe |
| Health Locker | Set PIN · Unlock · Records · Upload · Record viewer · Share with time limit · Sharing history · Child vaccination schedule |
| Bookings and account | Bookings list and detail · Invoice · Cancel or reschedule · Raise dispute · Dispute status · Profile · Addresses · Language · Theme and accessibility · WhatsApp preferences · Help · Legal · Delete account |

## 2. Partner app

| Area | Screens |
|---|---|
| Onboarding | Language · Login · OTP · PIN or biometric · Partner category · Business details · Location pin · Photos · Licences · Bank, PAN and GSTIN checks · Verification status · Fix rejected document |
| Shared | Home with today's work · Branch switcher · Notifications · Booking list and detail · Staff and riders · Licence expiry · Wallet and payouts · Invoices and tax certificates · Disputes · Reviews · Profile · Settings · Legal |
| Doctor | Modes and fees · 30-day schedule · Leave · Appointment detail with shared records · Video, audio and chat · Visit code · Write prescription · Lab advice |
| Retail pharmacy | Shop timings · Incoming prescription · Build quote · Submit bid · Suggest generic · Prepare order · Assign rider · Handover code |
| Laboratory | Test and package list · Prices and preparation · Slots · Assign phlebotomist · Sample received code · Upload report |
| Ambulance | Vehicles · Vehicle documents · Drivers · Link driver and vehicle · Rate card · Requests · Live fleet map · Trip history |

## 3. Rider app

| Area | Screens |
|---|---|
| Onboarding | Language · Login · OTP · PIN or biometric · Link to partner · Personal details and selfie · Licence, vehicle and police documents · Verification status |
| Shared | Home with online switch · Choose vehicle · Incoming request · Job list and detail · Navigation · Offline queue status · Cash ledger · Earnings · Document expiry · Profile · Settings with night mode |
| Pharmacy delivery | Pickup code · In transit · Delivery code · Cash collected |
| Lab collection | Patient check · Arrival code · Collection checklist and barcodes · Cold box · Lab drop-off code |
| Doctor home visit (Q12) | Visit start code · Patient records · Visit end code · Prescription upload |
| Ambulance driver | Trip alert · To pickup · Boarding code · In transit · Drop code · Trip summary |

## 4. Web

- **/user, /partner, /rider:** the same release 1 flows in responsive layouts. Live tracking is built but off by default.
- **Web only:** email OTP, staff login with user ID and password, staff roles, NRI registration and international card payment.

## 5. Admin panel

Login · Dashboard · Staff and roles · Audit log · Verification queue · Document review · Partners · Riders · Users · Specialties and lab categories · Quick Actions · Bookings · Live trips · Concierge desk · Misconduct reports · Fees · Settlements · Refunds · Cash settlement · Disputes · Support · Banners · Health camps · Languages · Message templates · Legal content · Service areas · Settings · Reports

Requirements: [ADMIN-PANEL-SCOPE.md](ADMIN-PANEL-SCOPE.md).

## 6. Main flows to test end to end

| Flow | Steps |
|---|---|
| Video consultation | Book and pay → doctor notified → call → both confirm → prescription in Health Locker → invoice → payout |
| Clinic visit | Book and pay → clinic check-in code → consultation → prescription → rating |
| Home visit | Book → live arrival → start code → end code → prescription |
| Medicine by quotes | Upload prescription → pharmacies quote → choose and pay → pickup code → tracking → delivery code → refill reminder |
| Lab home collection | Book → phlebotomist assigned → arrival code → barcodes → lab drop-off code → report |
| Ambulance | Pickup and drop → nearest drivers alerted → first accepts → boarding code → drop code → fare and receipt |
| SOS | Double tap → 3-second countdown → family siren → live location → marked safe |
| Dispute | Raise issue → payout held → admin decides → refund or release |
| Licence expiry | Reminders → listing hidden → renewed document approved → listing visible |

## 7. SOW coverage

Every SOW module and where it is handled.

### User SOW

| Module | Release |
|---|---|
| 1 Login, languages, accessibility | 1 |
| 2 Home, camps, concierge, cab links | 1 |
| 3 Health Locker and vaccination | 1; ABHA later (Q18) |
| 4 Quick Actions | 1; Require Blood tile appears with Module 7 |
| 5 Book a Doctor | 1 |
| 6 Order Medicines | 1 for local pharmacy and quotes; warehouse (Q14) and AI suggestions later |
| 7 Blood bank and donors | Later |
| 8 Family cluster and SOS | 1 (Q16) |
| 9 Doctor specialties | 1 |
| 10 Laboratory | 1; AI report explanation and trends later |
| 11 IVF | Later |
| 12 Oxygen | Later |
| 13 Caretaker and nursing | Later |
| 14 Rehabilitation | Later |
| 15 PM-JAY hospitals | Later |
| 16 Mediclaim | Later (Q20) |
| 17 Hospitals directory | Later |
| 18 Equipment and resale | Later |
| 19 Ambulance and hearse van | 1 for ambulance; hearse van later (Q11) |
| 20 Therapies and gym | Later (Q7, Q8) |
| 21 Other services | Later |

### Partner SOW

| Module | Release |
|---|---|
| 1 Platform, 2 Login and verification | 1 |
| 3 Doctors, 4 Retail pharmacy, 6 Laboratory, 16 Ambulance | 1 |
| 5 Wholesale pharmacy | Later (Q14) |
| 7 Radiology | Later (Q6) |
| 8 Blood bank, 9 IVF, 10 Oxygen, 11 Nursing, 12 Rehab, 13 Hospitals, 14 Mediclaim, 15 Equipment | Later |
| 17 Hearse van, 18 Therapies and gym, 19 Other services | Later |
| 20 Invoices, settlement, legal | 1 |

### Rider SOW

| Module | Release |
|---|---|
| 1 Core and onboarding | 1 |
| 2 Pharmacy, 3 Lab, 5 Doctor home visit, 9 Ambulance | 1 |
| 4 Oxygen, 6 Nursing, 7 Rehab, 8 Equipment, 10 Hearse van, 11 Therapies, 12 Other services | Later |
| 13 GPS, offline OTP, ledger | 1 |

### Web SOW

| Section | Release |
|---|---|
| 1 Architecture, staff login, NRI access | 1 |
| 2 Portals | 1 for release 1 services, then with each category |
| 3 Legal, API and ownership | Applies throughout |
