# Happy Health 24: Promotional Banners and Ads

Draft 1, 24 December 2026. For discussion with Globalize Healthcare Private Limited.

The client wants partners to promote themselves on the User app home page. Space is limited: if every partner who pays gets a banner, the home page becomes an ad board and users stop trusting it. This plan limits the space, shares it fairly, and lets the client charge for it.

## 1. Where ads can appear

| Placement | Where | How many at once | Release |
|---|---|---|---|
| **Home banner carousel** | Top of the User app home page | 5 slides | 1 |
| **Home offer strip** | Middle of home, small cards | 4 cards | 1 |
| **Category banner** | Top of Doctors, Pharmacy, Lab pages | 3 slides per category | 2 |
| **Sponsored listing** | In search and partner lists, marked "Sponsored" | First 2 results in a list | 2 |

**Never show ads on:** ambulance, SOS, hearse van, blood request, the payment page, prescriptions or reports. People in an emergency must not see ads.

Admin can change the numbers above for each placement.

## 2. How limited space is shared

### 2.1 The unit we sell: a slot

A **slot** is one position in one placement, in one area, for one week.

> Example: "Home carousel, position 2, Vadodara district, week of 5 January".

- **Area:** district at launch. Later also city or pincode, as banners are already targeted that way (ADMIN-PANEL-SCOPE H3).
- **Week:** Monday to Sunday. Short and simple to plan; partners can book several weeks.

### 2.2 Reserved slots for the platform

Position 1 of the carousel and 1 card in the offer strip always belong to the platform: health camps, Happy Health 24 offers, public health messages, a new city launch. So of 5 carousel slides, **4 are for sale**.

### 2.3 Sharing a slot: rotation

Each paid position can be shared by up to **3 partners**. Each time a user opens the home page, the app picks one of the three to show in that position. So each partner gets about a third of the views.

In one district, in one week:
- 4 paid positions × 3 partners = **12 partners** can run home carousel ads at once.
- A partner who wants more views books a **whole position** (no sharing) at a higher price.

**Rotation rules:**
- The same user sees the same ad at most 3 times a day (frequency cap). After that, the next ad in the rotation shows.
- The order of slides is shuffled for each user, so no paid ad is always first.
- An ad from a partner who is offline, on holiday or hidden (expired licence) stops showing at once. Unused days are credited back to the partner.

### 2.4 When more partners want ads than there are slots

Release 1 (simple, admin-run):

1. **First come, first served** for each week, booked up to 8 weeks ahead.
2. **One category, one position:** no more than 2 pharmacies in the same week's carousel in one district, so users see a mix of services.
3. **One partner, one position:** a partner cannot book every position in a district.
4. **Waitlist:** when the week is full, partners join a waitlist and are offered the next free week, or any slot that frees up.
5. **Price by demand:** admin sets a higher price for busy districts and for positions 2 and 3, which more people see.

Release 2 (when there is regular demand), **weekly bidding**:

- Each partner says the most they will pay for a position for a week.
- Bidding closes on Thursday for the next week.
- Winners are chosen by **bid × quality score**. Quality score comes from the partner's rating, response time and how often users click their ad. A partner with good service and a slightly lower bid can win against a poor partner with a high bid. This keeps quality on the home page.
- Winners pay just above the next bid, not their full bid (second-price), so partners don't need to guess.

For the client this is like Google ads, but weekly and much easier to understand. We suggest starting with release 1 and moving to bidding only when the waitlist is long.

## 3. How a partner books an ad (Partner app)

1. **Promotions → Create ad.**
2. Choose placement, district and weeks. The app shows free slots, shared or whole, and the price.
3. Make the banner (section 4).
4. Choose where a tap goes: the partner's profile, one service or package, or an offer.
5. Pay: from wallet balance or online. Price plus 18% GST, with a GST invoice.
6. Admin approves the content (section 5). If rejected, the partner sees the reason and can fix it; if not fixed before the start date, the money is refunded.
7. During the campaign: views, taps and bookings that came from the ad.

## 4. The banner itself: a template, not a free image

If partners upload their own image, the home page will look messy, text inside images cannot be translated into the 22 languages, and medical claims are hard to check.

So partners fill a **template**:
- Headline (short), one line of detail, offer label (for example "20% off")
- One photo from their gallery, or a service image from our 3D image set
- Button text from a fixed list: Book now, Order now, View offer

The app draws the banner in the Happy Health 24 style. The text is translated into the user's language (and reviewed) like the rest of the app. Admin can still upload a full custom image for big campaigns.

## 5. Ad rules (admin approves every ad)

Health advertising in India is regulated. Every ad needs admin approval before it goes live. The approval checklist:

- No claim to cure or treat diseases listed under the Drugs and Magic Remedies (Objectionable Advertisements) Act.
- No ads for prescription medicines to the public. A pharmacy can advertise its service and delivery, not a specific prescription drug.
- No success-rate promises for IVF (ART Act); no sex determination of any kind (PCPNDT Act).
- Doctors: under NMC rules, doctors' own advertising is restricted. Allow only plain information: name, qualification, specialty, clinic, timing, fee. The client's lawyer should confirm this.
- Follows ASCI guidelines for healthcare ads; no "best", "No. 1" or "guaranteed" without proof.
- Always marked **"Ad"** or **"Sponsored"**.

Targeting is by area and service category only. Ads must never be targeted using a user's health records, prescriptions or past diseases (DPDP Act).

## 6. Pricing (suggested starting points)

| Placement | Shared position (1 of 3) | Whole position |
|---|---|---|
| Home carousel, positions 2 to 3 | Price A per week per district | About 2.5 × A |
| Home carousel, positions 4 to 5 | About 0.7 × A | About 1.8 × A |
| Home offer strip card | About 0.5 × A | About 1.2 × A |

The client chooses A per district (for example by population and number of users). A whole position costs less than 3 shared ones, so partners have a reason to buy it.

**Proposed:**
- First ad free for new partners (one shared week) so they try it.
- Subscription plan partners get one shared week free each month.
- Later, pay per 1,000 views (CPM) as another option, once view counts are reliable.

## 7. What the platform needs to build

### Admin panel

| Feature | Release |
|---|---|
| Placements: positions, sharing limit, reserved positions, areas, on or off | 1 |
| Price list per placement, position and district, with effective dates | 1 |
| Slot calendar: who has booked what, waitlist | 1 |
| Approval queue for ads, with reject reasons | 1 |
| Platform's own banners (camps, offers) in reserved positions | 1 |
| Pause an ad at once (complaint or partner hidden) and credit unused days | 1 |
| Reports: views, taps, bookings, revenue per placement and district | 1 |
| Weekly bidding and quality score | 2 |

### Partner app

| Feature | Release |
|---|---|
| Promotions: free slots and prices, booking, template editor, payment | 1 |
| My ads: status, views, taps, bookings | 1 |
| Waitlist | 1 |
| Bidding | 2 |

### User app

| Feature | Release |
|---|---|
| Carousel and offer strip draw banners from the server for the user's district, with rotation and frequency cap | 1 |
| "Ad" label, tap to profile, service or offer | 1 |
| Count views (banner fully on screen for 1 second) and taps | 1 |

### Backend (short)

- **Placement** (home carousel, positions, sharing limit, reserved positions)
- **Slot booking** (placement, position, district, week, partner, shared or whole, price, status)
- **Ad** (template fields, target, approval status, reason)
- **Events** (view, tap, booking from ad), counted per day
- Choosing which ad to show: for the user's district and today's date, get the booked ads for each position, remove paused ones and ads this user has already seen 3 times today, then pick one at random.

## 8. Decisions needed from the client

| # | Question | Our suggestion |
|---|---|---|
| 1 | Banners at launch, or after a few months? | Platform banners at launch; paid partner ads once there are enough users to make them worth buying (about 2 to 3 months) |
| 2 | How many carousel slides, and how many reserved? | 5 slides, 1 reserved |
| 3 | How many partners share one position? | 3 |
| 4 | Area for slots? | District |
| 5 | Templates only, or custom images too? | Templates for partners; custom images by admin only |
| 6 | Who approves ads? | A Content role in the admin panel, using the checklist in section 5 |
