# Happy Health 24: How the Platform Works and Makes Money

Draft 1, 24 December 2026. For discussion with Globalize Healthcare Private Limited.

All rates in this document are **suggested starting points**, not decisions. They must be set as admin settings so they can change without an app update, and the tax lines must be confirmed by the client's CA (see [CLIENT-QUESTIONS.md](CLIENT-QUESTIONS.md), section D).

## 1. The four sides

| Who | App | What they do | How they pay or earn |
|---|---|---|---|
| **User** (patient, family) | User app, web | Finds a service, books, pays, tracks, rates | Pays the service price. Optionally buys a membership |
| **Partner** (hospital, clinic, doctor, pharmacy, lab, ambulance owner, nursing agency, etc.) | Partner app, web | Lists services and prices, accepts orders, delivers the service | Earns the service price, minus platform fee, taxes |
| **Rider** (delivery boy, phlebotomist, driver, home staff) | Rider app | Picks up, delivers, collects samples, drives | Earns per task, from the partner or from the platform |
| **Admin** (client's staff) | Admin panel | Verifies partners, sets fees, handles disputes, pays out | Keeps the platform fee, subscriptions and delivery margin |

The platform is a **technology intermediary**: the partner sells the medicine or service and is responsible for it. Happy Health 24 connects, collects payment through a licensed payment gateway, and settles to the partner. This keeps the client out of the medical and drug-selling liability, and it decides how the money must flow (section 4).

## 2. How each main service works

### 2.1 Medicine order (with delivery)

1. User uploads a prescription or searches medicines, adds to cart.
2. Nearby verified pharmacies see the order (or bid on it, if pharmacy bidding is on). The pharmacist checks the prescription and confirms.
3. User pays online, or chooses cash on delivery where admin has turned it on.
4. Pharmacy packs. A rider is assigned (see section 3).
5. Rider picks up, user tracks live, rider hands over with the 4-digit delivery OTP.
6. After OTP, the order is complete. Pharmacy payout is released on the next settlement cycle, minus platform fee and taxes.

### 2.2 Doctor consultation

1. User picks a specialty, doctor and slot: video, audio, clinic visit or home visit.
2. User pays upfront.
3. Consultation happens. Start and end are confirmed by OTP (clinic, home) or by the call itself (video).
4. Doctor writes the e-prescription; it goes into the user's Health Locker.
5. Doctor's payout is released, minus the platform fee.

### 2.3 Lab test with home sample collection

1. User books a test or package and a time slot.
2. Lab assigns its phlebotomist (Rider app). OTP at the door.
3. Sample reaches the lab, report is uploaded into the Health Locker.
4. Lab payout is released after the report is uploaded, not at sample pickup.

### 2.4 Ambulance

1. User taps Ambulance (or SOS), picks type: basic, ICU, with oxygen, etc.
2. Nearest available verified ambulances get the request; first to accept gets it.
3. Fare is shown upfront as base plus per km. **The trip is never blocked on payment**: user can pay at drop.
4. Pickup and drop OTPs. Payout to the ambulance owner (or fleet owner) after drop.

### 2.5 The other categories

The other 13 categories reuse the same seven engines (appointment, order and delivery, trip, request and quote, rental, shift and package, directory) as described in [PROJECT-CONTEXT.md](PROJECT-CONTEXT.md), section 4. The money rules below apply to all of them; only the rates change.

## 3. Delivery: who delivers

We suggest three delivery modes, chosen per partner:

| Mode | Who delivers | Who pays the rider | When |
|---|---|---|---|
| **A. Partner's own staff** | Rider registered under that pharmacy or lab | The partner, outside the platform | Release 1 |
| **B. Platform rider pool** | Independent riders onboarded by Happy Health 24 | The platform, per delivery | Release 2, city by city |
| **C. Third-party logistics** | Hyperlocal delivery APIs (for example Shadowfax, Porter), Shiprocket-type couriers for 1 to 2 day delivery | The platform, per delivery | For central warehouse and equipment resale |

**Why this order:** Mode A needs no rider fleet and lets the business start. Mode B gives the client control of speed and quality and a delivery margin, but needs order volume in a city first (a rider needs roughly 15 to 25 orders a day to stay). Mode C covers places and order types where a local fleet does not make sense.

**Delivery fee to the user:**
- Mode A: the pharmacy sets its own fee and free-delivery amount (as already suggested in CLIENT-QUESTIONS #25).
- Mode B and C: the platform sets the fee by distance slab, for example free above a basket value, small fee below it. Membership users get free delivery.

**Rider pay (mode B):** base amount per task, plus per km beyond a set distance, plus incentives (daily task targets, rain or night bonus). Paid weekly. Cash collected on COD orders counts against a cash limit; new COD orders stop until the rider deposits (already in Rider SOW 14.1).

## 4. How money flows

Use a payment gateway with split settlement (for example Razorpay Route or Cashfree Easy Split). The client should **not** collect money into its own bank account and pay partners later: holding other people's money for settlement needs a Payment Aggregator licence from RBI. The gateway holds it and splits it.

```
User pays ₹1,000 ──► Payment gateway (holds the money)
                         │
                         ├─► after OTP / completion + settlement cycle
                         │      ├─► Partner bank account: ₹1,000 − fee − GST on fee − TCS − TDS
                         │      └─► Platform account: fee + GST on fee
                         │
                         └─► TCS and TDS deposited with the government by the platform
```

**Example: ₹1,000 medicine order, 8% platform fee** (illustrative; the CA confirms the tax base and rates)

| Line | Amount |
|---|---|
| Order value (pharmacy's invoice) | ₹1,000.00 |
| Platform fee 8% | − ₹80.00 |
| GST 18% on platform fee | − ₹14.40 |
| GST TCS 0.5% (Sec. 52 CGST) on net taxable value | − about ₹4.50 |
| Income-tax TDS 0.1% | − ₹1.00 |
| **Pharmacy receives** | **about ₹900** |
| **Platform keeps** (fee, before its own GST payment) | **₹80** |

**Settlement cycle (suggested):** T+2 days after completion for most services; T+7 for categories with more returns or disputes (equipment, rentals). A dispute holds only that order's payout. Payouts and fees go into an append-only ledger in paise, as planned.

**Cancellations:** if the user cancels late, part of the cancellation fee goes to the partner (they lost the slot), part to the platform. If the partner cancels, the user gets a full refund and the partner gets a penalty point; repeated cancellations lower their ranking.

## 5. Revenue model

### 5.1 Partner side: three plans (partner picks one)

| Plan | Monthly fee | Platform fee per order | Good for |
|---|---|---|---|
| **Commission only** | ₹0 | Category rate (table 5.2) | New or small partners. No risk to join |
| **Hybrid** | Low fixed fee | About half the category rate | Growing partners |
| **Subscription** | Higher fixed fee | 0% or a small fixed amount per order | High-volume hospitals, chains |

All three plans get the same listing. Paid add-ons (section 5.4) are separate. Admin can also set a custom rate per partner (already in ADMIN-PANEL-SCOPE F1).

### 5.2 Suggested starting fees by category

| Category | Suggested platform fee | Notes |
|---|---|---|
| Pharmacy | 4% to 8% of order value | Medicine margins are thin; a high fee pushes pharmacies to raise prices or leave |
| Lab tests | 15% to 25% | Labs have high margins and already pay aggregators at this level |
| Doctor consultation | Flat fee per booking (for example ₹30 to ₹80) or subscription | See section 6.1: avoid calling it a "commission" on the doctor's fee |
| Hospital bookings, surgery packages | Fixed lead fee or subscription | High ticket, low volume |
| Ambulance | Flat ₹50 to ₹150 per trip, or 8% to 10% | Keep it low; never surge price in emergencies |
| Nursing, caretakers, home care | 12% to 20% | Shift-based, recurring |
| Equipment rental, oxygen | 10% to 15% of rent, nothing on deposit | Deposit belongs to the user |
| Gym, therapy, wellness | 10% to 15% | |
| Insurance | Earned as commission from the insurer through a licensed broker or corporate agent only | Needs IRDAI registration; the platform cannot take it otherwise |

These are starting points from how Indian health marketplaces commonly price. Test them with the first 20 to 30 partners in each category before fixing them.

### 5.3 User side: no fee per booking, optional membership

Charging users a fee on each booking hurts trust in a health app, so we suggest **no platform fee for users** at launch (CLIENT-QUESTIONS #26). Instead, offer an optional membership later:

**Happy Health 24 Plus** (example: monthly, quarterly, yearly; individual and family)
- Free delivery on medicine orders
- Extra discount on lab tests (funded by labs that opt in, in return for more orders)
- A set number of free or reduced-fee doctor consultations per month (paid to doctors by the platform)
- Priority Care Concierge callback
- Covers the whole Family Cluster in the family plan

**Never include in the membership:** faster ambulance, emergency access or any benefit that sounds like insurance cover. Emergency help must be equal for everyone, and anything that looks like cover needs IRDAI approval.

Launch membership only after there is regular repeat usage (for example 3 to 6 months after launch), otherwise few will buy it.

### 5.4 Other revenue

| Source | How |
|---|---|
| Featured listing | Partners pay to appear at the top in their area. Always marked "Sponsored". Never in ambulance or emergency results |
| Banner ads | Partners book home page banner slots by district and week; see [PROMOTIONS-PLAN.md](PROMOTIONS-PLAN.md) |
| Delivery margin | Mode B: delivery fee charged minus rider pay |
| Partner software | Billing, e-prescription pad, patient records, inventory: included in Subscription plan; this is what makes a partner stay on the plan |
| Corporate health plans | Sell membership in bulk to companies for their employees (later) |
| Health camp sponsorship | Partners or brands sponsor free camps |

## 6. Rules that change the plan

### 6.1 Doctors and commission

India's NMC rules (Professional Conduct Regulations) forbid doctors from paying or receiving commission for referring patients. A cut of the doctor's consultation fee could be read that way. Safer: charge doctors a **fixed technology or listing fee** (per booking or monthly), shown as a platform service fee on the invoice. The client's lawyer should confirm the wording.

### 6.2 Medicines

- Prescription medicines are sold only against a valid prescription checked by the pharmacist, not by the platform.
- Schedule X and narcotic medicines are not sold through the app.
- No platform-funded deep discounts on medicines in release 1; the rules for online pharmacies are still in draft and this is where regulators watch most.

### 6.3 Ambulance and emergency

- No surge pricing, no payment before pickup, no sponsored ranking.
- If no ambulance accepts within a set time, show government 108/112 straight away.

### 6.4 Data

Health data falls under the Digital Personal Data Protection Act. Commission or ad revenue must never use patient health data for targeting without clear consent.

## 7. Recommendations to make it better

1. **Launch in one city first** (Vadodara), with the four release 1 services. A marketplace works only when there are enough partners close to each user. Expand district by district.
2. **0% platform fee for the first partners** for 3 months (for example the first 100 per city). Supply comes first; users follow.
3. **Stop partners taking users offline:** the SOW blacklist rule handles cheating, but the real fix is to make the platform useful to partners: free billing, e-prescriptions, payments on time, patient reminders, ratings that bring new patients.
4. **Fast, predictable payouts** (T+2) are the biggest reason partners stay. Show each partner a clear ledger: order, fee, GST, TCS, TDS, net, bank reference.
5. **Rank by distance, rating, response time and price**, then mark paid placements as "Sponsored". If paying partners always rank first, users stop trusting the list.
6. **Partner quality score:** acceptance rate, cancellations, late arrivals, ratings. Low score lowers ranking, then pauses the listing.
7. **Refill reminders and reorder** for chronic patients (already in User SOW 7.2) are the strongest repeat-order driver. Build them well.
8. **Coupons and referral system in admin:** first-order discount, refer a friend, partner-funded offers, with a budget cap per campaign.
9. **Care Concierge for people who cannot use the app** (elderly, rural): a phone line where staff place the order for them. Already in the SOW; it also brings orders from the village and senior segments.
10. **Measure from day one:** orders per day per city, repeat users after 30 days, partner acceptance rate, delivery time, cancellations, revenue per order. Add these to the admin dashboard.

## 8. Additions needed in the Admin Panel scope

These are not yet in [ADMIN-PANEL-SCOPE.md](ADMIN-PANEL-SCOPE.md) and follow from this plan:

| Item | Release |
|---|---|
| Partner plans: create Commission, Hybrid and Subscription plans with fees per category and effective dates | 1 |
| Partner subscription billing: invoices with GST, auto-renewal, grace period, downgrade when unpaid | 1 |
| Cancellation fee rules per category, and the split between partner and platform | 1 |
| Coupons, referrals and campaign budgets | 1 |
| Featured listing and banner slot sales | 2 |
| Platform rider pool: onboarding, delivery zones, pay rates, incentives, weekly payouts | 2 |
| Delivery fee slabs by distance and basket value | 2 |
| User membership plans and benefits | 2 |
| Third-party logistics integration | Later |

## 9. Decisions needed from the client

| # | Question | Our suggestion |
|---|---|---|
| 1 | Which partner plans to offer at launch? | All three, with Commission only as the default |
| 2 | Starting fee per release 1 category? | Use table 5.2 as the starting point, 0% for the first 3 months |
| 3 | Platform rider pool: when and where? | After a city has steady order volume; release 2 |
| 4 | User membership: yes or no, and when? | Yes, 3 to 6 months after launch |
| 5 | Payment gateway with split settlement? | Razorpay Route or Cashfree, account in the client's company name |
| 6 | Doctor fee wording? | Fixed platform fee, confirmed by the client's lawyer |
| 7 | Insurance: will the client get a broker or corporate agent licence, or partner with one? | Partner with a licensed broker first |
| 8 | Settlement cycle? | T+2 for most, T+7 for rentals and equipment |
