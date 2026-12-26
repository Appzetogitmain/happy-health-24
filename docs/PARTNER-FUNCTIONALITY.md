# Happy Health 24: Partner App Functionality (Release 1)

Draft 1, 24 December 2026. Based on the Partner SOW (modules 1 to 4, 6, 16 and 20), [BUSINESS-MODEL-PLAN.md](BUSINESS-MODEL-PLAN.md) and the current Partner app (`apps/partner`).

**Release 1 covers** Doctors, Retail Pharmacy, Pathology Labs and Private Ambulance. **Delivery in release 1** uses the partner's own staff: a pharmacy's riders, a lab's phlebotomists, an ambulance owner's drivers. They sign in to the Rider app, linked to the partner.

**Proposed** marks features that are not in the SOW but that the business plan needs.

## 1. Features every partner gets

### 1.1 Sign in and switching branches

- Separate partner mobile number, which must differ from any User app number. 6-digit OTP by SMS or WhatsApp, auto-read, 30-second resend.
- Quick repeat login with a 4-digit app PIN or fingerprint/face.
- Branch switcher in the header for hospitals, chains and labs with several centres. Each branch has its own services, staff, orders and payouts, under one owner.
- **Proposed:** Owner and Manager roles inside one partner. Managers handle orders; only the owner sees the bank details and payouts.

### 1.2 Onboarding and verification

| Step | What the partner does | What happens |
|---|---|---|
| Category | Picks Doctor, Pharmacy, Lab or Ambulance | Decides the documents and screens that follow |
| Business details | Legal name, owner, address, map pin, storefront photo, unlimited photos | Legal fields saved in ALL CAPS |
| Bank and tax | Bank account, IFSC, PAN, GSTIN | Automatic checks: bank account (penny drop), PAN, GSTIN |
| Documents | Category licences (table in section 2) | Checked automatically where an API exists (ABDM for doctors and facilities, Vahan for vehicles); the rest go to the admin queue |
| Plan and agreement | **Proposed:** picks Commission, Hybrid or Subscription plan and accepts the partner agreement | Fee terms recorded with date and version |
| Status | Waits | Sees each document as approved or rejected, with the reason; can re-upload just that document |

Once live, the **Compliance** screen shows every licence with its expiry date. Reminders come at 30, 15 and 7 days. On expiry the listing is hidden automatically until the renewed document is approved.

### 1.3 Today (home)

- **Online/Offline switch.** Offline means no new orders; current orders continue.
- Today's numbers: new orders, in progress, completed, today's earnings.
- Alerts: documents expiring, payout held, low rating, subscription due.
- Holiday mode with dates, so users see "Closed until…".

### 1.4 New order alert and accepting

- New order: loud repeating sound, full-screen card, even with the app in background.
- Card shows the service, amount, distance, payment mode (online or cash) and the time left to answer.
- **Accept** or **Reject** (rejection needs a reason).
- No answer within the set time (admin setting, for example 3 minutes for pharmacy and 60 seconds for ambulance): the order goes to the next partner. Missed orders lower the partner's response score.

### 1.5 Bookings

- Tabs: New, Active, Completed, Cancelled.
- Order detail: status timeline, beneficiary (Self, Family member or Other), items or service, address, documents the patient chose to share, payment and invoice.
- 4-digit OTP entry at each handover. Offline OTP works where there is no network and syncs later.
- Chat with the user, and masked calling (direct number for ambulance, as suggested in CLIENT-QUESTIONS #10).
- Partner cancellation needs a reason. It refunds the user in full and adds a penalty point.

### 1.6 Services and prices

Each category has its own catalogue screen (section 2). Price changes apply to new orders only; orders already placed keep their price.

### 1.7 Staff and riders (delivery in release 1)

| Feature | Details |
|---|---|
| Add staff | Name (ALL CAPS), photo, mobile, role: delivery rider, phlebotomist, driver, paramedic, front desk |
| Staff documents | Driving licence, vehicle RC and insurance (riders, drivers); police verification certificate (phlebotomists, home staff) |
| Invite | Staff member gets an SMS link, installs the Rider app and logs in with their own number. They see only this partner's tasks |
| Assign | Partner picks a staff member for each order, or sets **auto-assign** to the nearest free rider |
| Live tracking | Map of all staff on active tasks |
| Cash on delivery | Cash each rider is holding; a set limit blocks new cash orders for that rider until they hand the cash to the partner and the partner marks it received |
| Performance | Tasks done, on-time rate, ratings |
| Remove | Removing a staff member signs them out of the partner's tasks at once |

The rider is paid by the partner outside the platform in release 1. The app only tracks tasks and cash.

### 1.8 Wallet and payouts

- Each order line: gross amount, platform fee, GST on the fee, TCS, TDS, net payout.
- Payout batches with date, bank reference (UTR) and status.
- Held payouts, with the dispute they belong to.
- Downloads: monthly statement, TDS and TCS certificates, platform fee GST invoices.
- **Proposed:** subscription bill and payment for Hybrid and Subscription plans.
- Cash on delivery orders: the platform fee is deducted from the next online payouts. If online payouts are not enough, the partner pays the balance from the app.

### 1.9 Ratings, disputes, support

- Ratings with comments; **proposed:** partner can reply once, publicly.
- Disputes: partner sees the user's complaint and can reply with photos or documents before admin decides.
- Help articles and support tickets.

### 1.10 Promotions (proposed)

- Book home page banners and sponsored listings: see [PROMOTIONS-PLAN.md](PROMOTIONS-PLAN.md).
- Create offers paid for by the partner, such as 10% off lab packages or free delivery above ₹500. Admin approves them.

### 1.11 Insights (proposed)

Orders, revenue, average rating, response time, cancellations and repeat patients, by week and by month. Simple charts, with export to Excel.

### 1.12 Account

Profile, branches, bank details (change needs OTP and re-verification), plan, language (English plus 22), light or dark mode, notification settings, agreement and policies, sign out, delete account.

## 2. Features by category

### 2.1 Doctors (SOW module 3)

**Documents:** medical council registration, degree certificates, clinic registration (for OPD). ABDM HPR check where available.

**Services and prices:**
- Turn on any of 5 modes with a separate fee for each: video, audio, chat, home visit, clinic OPD.
- Specialty and sub-specialty from the admin list.
- **Proposed:** a free follow-up window, for example a free revisit within 7 days.

**Schedule:**
- Slots up to 30 days ahead, with weekly days off and leave dates.
- Slot length: 10, 15, 20 or 30 minutes for tele and OPD; 2 or 3 hours, or a custom length, for home visits.
- Block a slot, or close the whole day, at short notice. Users already booked are told and refunded or rescheduled.

**Consultation flow:**

```
Booked ──► Reminder (patient and doctor) ──► Consultation ──► E-prescription ──► Completed
                                               │
                     Video/audio: 15-minute call, either side can end it once history is complete
                     Clinic/home: 4-digit OTP check-in
```

- Before the call: the patient's telemedicine consent and the reports they shared.
- After: digitally signed e-prescription (Schedule X and NDPS medicines blocked) and lab test advice. Goes to the user's Health Locker and WhatsApp.
- **Proposed:** a one-tap "order these medicines" and "book these tests" button for the patient, on the prescription.
- No-show: if the patient does not join within 10 minutes, the doctor marks a no-show and the cancellation rule applies.
- Home visits: the doctor does the whole visit in the Partner app (CLIENT-QUESTIONS #12), with live location shared while on the way.

### 2.2 Retail pharmacy (SOW module 4)

**Documents:** retail drug licence (Form 20/21), registered pharmacist certificate, GSTIN, storefront photo.

**Catalogue:**
- Medicines from a shared master list (name, salt, strength, pack, MRP). The pharmacy marks what it stocks and its discount, so it does not type each medicine.
- Bulk upload by Excel. Stock switch: in stock or out of stock.
- Delivery settings: delivery radius, delivery fee, free delivery above an amount, self pickup on or off, opening hours or 24×7.

**Order flow:**

```
New order ──► Pharmacist checks prescription ──► Accept (or change cart) ──► Packing ──► Ready
   ──► Rider assigned ──► Picked up ──► Delivered with OTP ──► Completed
                                      └► Failed delivery (user not available) ──► return to store
```

- **Prescription check:** the pharmacist looks at the photo and approves, rejects (with reason) or asks for a clearer photo. Schedule H/H1 needs a valid prescription; Schedule X is blocked.
- **Change cart:** if an item is out of stock, the pharmacy marks it or suggests a generic substitute with the same salt. The user approves the changed cart and price before packing. Without approval, nothing changes.
- **Bidding** (where admin turns it on): the pharmacy receives nearby prescription requests and sends a quote (items, discount %, stock, delivery time). The user picks one quote.
- Final GST tax invoice with batch number and expiry for each item, generated by the app.
- Refill reminders to the user 3 days and 1 day before their medicines run out bring repeat orders back to the same pharmacy.

### 2.3 Pathology lab (SOW module 6)

**Documents:** clinical establishment registration or NABL certificate, pathologist qualification (MD Pathology), police verification for each phlebotomist.

**Catalogue:**
- Tests and packages: name, sample type, fasting instructions, report time, price, home collection on or off, home collection charge.
- Package builder: group tests into a package with one price.
- Collection slots per area and the maximum bookings per slot, so phlebotomists are not overbooked.

**Order flow:**

```
Booked ──► Phlebotomist assigned ──► On the way (live tracking) ──► Collection OTP at home
   ──► Lab drop-off OTP ──► Processing ──► Report uploaded ──► Completed (payout released)
```

- Lab visit instead of home collection: patient checks in with OTP at the lab.
- Report: pathologist-signed PDF, to the user's Health Locker and WhatsApp. Report delay past the promised time shows the user a notice and lowers the lab's score.
- Re-collection when a sample is rejected, at no charge to the user.

### 2.4 Private ambulance (SOW module 16)

**Partner is the owner or fleet operator.** Each vehicle and driver is added separately.

**Documents:** for each vehicle: RC, insurance, RTO ambulance permit, fitness certificate, PUC, equipment photos inside and outside. For each driver: driving licence, photo, mobile. For ICU: paramedic or doctor details. Vahan check on the vehicle.

**Fleet screen:**
- Vehicles with type (regular, AC, ICU; air ambulance comes later as an enquiry) and status: available, on trip, off duty, blocked (expired document).
- Driver assigned to each vehicle for the shift.

**Rate card for each type:** base charge, per km rate, add-ons (oxygen, ventilator, paramedic), waiting charge per hour, tolls at actual cost.

**Trip flow:**

```
Request (nearest available vehicles, 60-second timer) ──► Accept + assign vehicle and driver
   ──► Driver on the way (live tracking to user) ──► Pickup OTP ──► Trip ──► Drop OTP
   ──► Final fare (actual km + waiting + tolls) ──► Payment (online or cash) ──► Completed
```

- Scheduled trips: a From → To booking for a date and time (discharge, transfer).
- The trip is never held for payment. Cash is collected at drop where the user chose it.
- Fare above the estimate by more than a set amount needs a reason, and is shown to the user and admin.
- If no partner accepts, the user is shown 108/112 at once.

## 3. What exists today and what is new

The Partner app has these screens on sample data: login, OTP, language, onboarding (category, business, bank and tax, documents, status), Today, Bookings, booking detail, Wallet, Account, Services, Compliance, Staff.

| Needed for release 1 | Where |
|---|---|
| New order alert with timer, accept and reject | New, on top of Today |
| OTP entry and status steps for each category | Extend booking detail |
| Doctor schedule and consultation room | New |
| Pharmacy prescription check, change cart, bidding | New, from booking detail |
| Lab catalogue, package builder, collection slots, report upload | Extend Services, new upload screen |
| Ambulance fleet, rate card, trip screen | New |
| Staff invite, assign, live map, rider cash | Extend Staff |
| Plan choice and agreement | New onboarding step |
| Branch switcher, owner and manager roles | New |
| Ratings, disputes, support | New, under Account |
| Promotions and offers | New (release 1 if the client wants banners at launch) |
| Insights | New |
