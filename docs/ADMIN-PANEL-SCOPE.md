# Happy Health 24: Admin Panel Scope (Draft for Approval)

Draft 1, 18 December 2026. Prepared for Globalize Healthcare Private Limited.

The four Scope of Work documents refer to an Admin Panel but do not define it in one place. This document collects those requirements so they can be approved before work begins.

**How to read it**
- **Source** gives the SOW and section: U = User v2.0, P = Partner, R = Rider, W = Web.
- **Proposed** marks items that are not in any SOW. We suggest them because the platform needs them to operate. Please accept or remove each one.
- **Release 1** covers the core platform, Doctors, Pharmacy, Laboratory and Ambulance. **Later** items follow with their service categories.

## 1. Staff access and security

| ID | Requirement | Source | Release |
|---|---|---|---|
| A1 | Role-based access for staff | W 1 (RBAC); admin use proposed | 1 |
| A2 | Audit log of staff actions | W 1; admin use proposed | 1 |
| A3 | Suggested roles: Super Admin, Verification, Operations, Care Concierge, Finance, Content, Support | Proposed | 1 |
| A4 | Two-step login for staff | Proposed | 1 |
| A5 | Patient health records hidden from staff by default; any access needs a reason and is logged | Proposed | 1 |

## 2. Dashboard

| ID | Requirement | Source | Release |
|---|---|---|---|
| B1 | Today's bookings, revenue, pending verifications, open disputes and expiring licences | Proposed | 1 |
| B2 | Filters by date, service, state and district | Proposed | 1 |

## 3. Partner and rider verification

| ID | Requirement | Source | Release |
|---|---|---|---|
| C1 | Verification queue for documents that cannot be checked by an API | P 3 | 1 |
| C2 | Show results of automatic checks: bank account, PAN, GSTIN, ABDM registry, vehicle RC and insurance | P 3 | 1 |
| C3 | Approve or reject each document with a reason the partner can see | P 3; reason proposed | 1 |
| C4 | Category-specific licence checklist | P 4 to 20 | 1, then per category |
| C5 | Track expiry dates with reminders at 30, 15 and 7 days | U 23(1) | 1 |
| C6 | Hide a partner automatically on expiry until a renewed document is approved | U 23(1), P 21.2(3) | 1 |
| C7 | Block a rider or vehicle automatically on expiry until renewal is approved | R 2.2 | 1 |
| C8 | Pause, hide or terminate a partner listing | P 21.2(3) | 1 |
| C9 | Blacklist a partner and forfeit pending payouts for verified off-platform dealing | P 21.2(4) | 1 |

## 4. Service categories

| ID | Requirement | Source | Release |
|---|---|---|---|
| D1 | Add and approve doctor specialties and sub-specialties, shown in the apps without an update | U 10.1, P 4 | 1 |
| D2 | Enable or disable a specialty by region (for example Sowa-Rigpa) | U 10.3 | 1 |
| D3 | Create and approve laboratory sub-categories | U 11.1 | 1 |
| D4 | Choose which services appear in Quick Actions | U 12.1, 14.1, 21.1 | 1 |
| D5 | Add rehabilitation sub-categories | U 15.1, P 13 | Later |
| D6 | Create, edit, order and activate therapy categories | U 21.1, P 19.1 | Later |
| D7 | Category builder for Other Healthcare Services, with rules: clinic only, home visit or pickup and drop, equipment and nursing package, mandatory prescription, OTP verification | U 22.1, P 20 | Later |
| D8 | New doorstep categories appear in the Rider app without an update | R 13, item 5 | Later |

## 5. Bookings and operations

| ID | Requirement | Source | Release |
|---|---|---|---|
| E1 | Search and view every booking with its status history, OTP events and payments | Proposed | 1 |
| E2 | Care Concierge desk: receive prescription photos and voice notes, call back, prepare a cart for the user to pay | U 3 | 1 |
| E3 | Handle emergency escalation and misconduct reports about home staff | U 14.3, 15.3 | 1 for home visits, then per category |
| E4 | Reassign or cancel a booking on behalf of a user or partner | Proposed | 1 |
| E5 | Live view of active ambulance trips | Proposed | 1 |
| E6 | Review blood requests and chat reports | U 8, section 5 | Later |

## 6. Payments and finance

| ID | Requirement | Source | Release |
|---|---|---|---|
| F1 | Set commission, subscription or hybrid fees per partner | U 7.2 | 1 |
| F2 | Settlement ledger: gross amount, platform fee and GST on it, TCS, TDS, net payout, bank reference | P 21.1 | 1 |
| F3 | Tax rates kept as settings with effective dates | Proposed | 1 |
| F4 | Refunds to the original payment source | U 23(2) | 1 |
| F5 | Hold a partner's payout while a dispute is open | U 23(3), P 21.2(6) | 1 |
| F6 | Turn the 20% to 30% token advance on or off for high-value orders | U 13.3, 23(2) | Later |
| F7 | Turn cash on delivery on or off | U 13.3, 15.3, 20.3; R 3 | 1 |
| F8 | Rider cash limits that block new cash orders until settled | R 14.1 | 1 |
| F9 | Proforma invoices, final invoices and downloadable TDS/TCS certificates | P 21.1 | 1 |
| F10 | Keep financial records for three years for audit | U 7.2 | 1 |

## 7. Disputes and support

| ID | Requirement | Source | Release |
|---|---|---|---|
| G1 | Dispute desk linked to the order, with resolution and payout release or refund | U 23(3) | 1 |
| G2 | Support tickets and help articles | Proposed | 1 |
| G3 | Review and remove abusive ratings | Proposed | 1 |
| G4 | Process account and data deletion requests | U 23(3) | 1 |

## 8. Content and communication

| ID | Requirement | Source | Release |
|---|---|---|---|
| H1 | Manage English and all 22 languages without an app update | U 2, P 2, R 2.1 | 1 |
| H2 | Mark each translation as machine-translated or reviewed | Proposed | 1 |
| H3 | Banners targeted by state, district, taluka or pincode | U 3 | 1 |
| H4 | Free health camps with "I Will Join" registrations and attendee counts | U 3 | 1 |
| H5 | Push, WhatsApp and SMS message templates | Proposed | 1 |
| H6 | Legal disclaimers, terms and privacy policy, with versions | Proposed | 1 |

## 9. Directories and bulk upload

| ID | Requirement | Source | Release |
|---|---|---|---|
| I1 | PM-JAY hospitals: upload, append or update from Excel or CSV, with "Last Updated" shown to users | U 16.2 | Later |
| I2 | Insurer directory from Excel or CSV, with logo, network hospital link and helpline | U 17.1 | Later |
| I3 | Turn each Mediclaim sub-module on or off | U 17.2 | Later |
| I4 | Hospital directory in four categories from Excel or CSV | U 18.2 | Later |
| I5 | Preview errors before an upload is applied | Proposed | Later |

## 10. Platform settings

| ID | Requirement | Source | Release |
|---|---|---|---|
| J1 | Switch live tracking on the web app on or off. Off by default | W, live tracking rule | 1 |
| J2 | Service areas by state, district or pincode | Proposed | 1 |
| J3 | Minimum app version and maintenance notice | Proposed | 1 |

## 11. Reports

| ID | Requirement | Source | Release |
|---|---|---|---|
| K1 | Bookings, revenue, payouts, taxes and refunds, with Excel export | Proposed | 1 |
| K2 | Partner performance: acceptance, cancellations, ratings | Proposed | 1 |

## Not included unless added in writing

- Accounting or payroll software integration
- A separate call-centre system
- Changes to patient medical records by staff

## Approval

| | Globalize Healthcare Private Limited | Development partner |
|---|---|---|
| Name | | |
| Designation | | |
| Signature and date | | |
