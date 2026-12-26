import assert from 'node:assert/strict';
import test from 'node:test';
import { INITIAL_ADMIN_STATE } from './seedData.ts';
import { approveDemoAd, cancelDemoBooking, cancellationWindow, changeDemoCampAttendance, demoAdPrice, demoAdVisible, demoUnusedAdCredit, documentStatus, eligibleRiders, normalizeCompliance, partnerCanList, processDemoDeletion, processDemoRefund, recordDemoCampaignUse, registerDemoCampAttendee, resolveDemoDispute } from './demoRules.ts';

test('expiry and manual blocks prevent listing or dispatch', () => {
  const expired = INITIAL_ADMIN_STATE.partners.find(item => item.id === 'PRT-03');
  assert.equal(documentStatus(expired.docs.find(doc => doc.id === 'clinical')), 'expired');
  assert.equal(partnerCanList(expired), false);
  assert.equal(normalizeCompliance(INITIAL_ADMIN_STATE).partners.find(item => item.id === 'PRT-03').status, 'hidden');
  const ambulance = INITIAL_ADMIN_STATE.bookings.find(item => item.kind === 'ambulance');
  assert.deepEqual(eligibleRiders(ambulance, INITIAL_ADMIN_STATE.riders), []);
});

test('dispute decision keeps refund and settlement states aligned', () => {
  const dispute = INITIAL_ADMIN_STATE.disputes[0];
  const result = resolveDemoDispute(INITIAL_ADMIN_STATE, dispute, 'refund');
  assert.equal(result.disputes[0].status, 'resolved_refund');
  assert.equal(result.settlements.find(item => item.bookingId === dispute.bookingId).status, 'forfeited');
  assert.equal(result.refunds.find(item => item.bookingId === dispute.bookingId).status, 'pending');
  assert.equal(result.bookings.find(item => item.id === dispute.bookingId).refundAmount, dispute.amountHeld);
});

test('full refund is queued only before the two-hour cutoff', () => {
  const booking = INITIAL_ADMIN_STATE.bookings.find(item => item.id === 'BK-2026-1044');
  assert.equal(cancellationWindow(booking), 'full_refund');
  assert.equal(cancellationWindow(booking, '2026-12-26T08:00:00+05:30'), 'review');
  const result = cancelDemoBooking(INITIAL_ADMIN_STATE, booking);
  assert.equal(result.bookings.find(item => item.id === booking.id).status, 'cancelled');
  assert.equal(result.refunds.find(item => item.bookingId === booking.id).amount, booking.paidAmount);
  assert.equal(cancelDemoBooking(result, result.bookings.find(item => item.id === booking.id)), result);
  const refund = result.refunds.find(item => item.bookingId === booking.id);
  const withHold = { ...result, settlements: [{ ...INITIAL_ADMIN_STATE.settlements[0], id: 'STL-TEST', bookingId: booking.id, status: 'on_hold' }, ...result.settlements] };
  const processed = processDemoRefund(withHold, refund);
  assert.equal(processed.refunds.find(item => item.id === refund.id).status, 'processed');
  assert.equal(processed.settlements.find(item => item.bookingId === booking.id).status, 'forfeited');
});

test('demo deletion clears linked user data and leaves a receipt', () => {
  const request = INITIAL_ADMIN_STATE.deletionRequests[0];
  const state = { ...INITIAL_ADMIN_STATE,
    familyMembers: [...INITIAL_ADMIN_STATE.familyMembers, { id: 'family-to-delete', userId: request.userId, name: 'Riya Chawla', relationship: 'Child', ageBand: 'Under 18' }],
    bookings: [{ ...INITIAL_ADMIN_STATE.bookings[0], id: 'family-booking', patientName: 'Riya Chawla', patientPhone: '' }, ...INITIAL_ADMIN_STATE.bookings],
    supportTickets: [{ id: 'ticket-with-note', requester: request.userName, role: 'User', subject: 'Private subject', status: 'open', updatedAt: '2026-12-25', notes: [{ author: 'Staff', body: 'Private note', at: '2026-12-25' }] }, ...INITIAL_ADMIN_STATE.supportTickets] };
  const result = processDemoDeletion(state, request);
  assert.equal(result.users.find(user => user.id === request.userId).recordsCount, 0);
  assert.equal(result.users.find(user => user.id === request.userId).phone, '');
  assert.equal(result.familyMembers.some(member => member.userId === request.userId), false);
  assert.equal(result.bookings.find(booking => booking.id === 'family-booking').patientName, `Deleted user ${request.userId}`);
  assert.equal(result.deletionRequests[0].status, 'processed');
  assert.equal(result.deletionRequests[0].phone, '');
  assert.deepEqual(result.supportTickets[0].notes, []);
  assert.equal(processDemoDeletion(result, result.deletionRequests[0]), result);
});

test('synthetic branch, vehicle, and family records match existing profiles', () => {
  for (const partner of INITIAL_ADMIN_STATE.partners) {
    assert.deepEqual(INITIAL_ADMIN_STATE.branches.filter(branch => branch.partnerId === partner.id).map(branch => branch.name), partner.branches);
  }
  for (const rider of INITIAL_ADMIN_STATE.riders.filter(item => item.vehiclePlate)) {
    const vehicle = INITIAL_ADMIN_STATE.vehicles.find(item => item.riderId === rider.id);
    assert.equal(vehicle?.plate, rider.vehiclePlate);
    assert.equal(vehicle?.model, rider.vehicleModel);
  }
  for (const user of INITIAL_ADMIN_STATE.users) {
    assert.equal(INITIAL_ADMIN_STATE.familyMembers.filter(member => member.userId === user.id).length, user.familyMembers);
  }
});

test('paid ad approval requires configured price and available slot', () => {
  const ad = INITIAL_ADMIN_STATE.partnerAds[0];
  assert.equal(approveDemoAd(INITIAL_ADMIN_STATE, ad), INITIAL_ADMIN_STATE);
  const priced = { ...INITIAL_ADMIN_STATE, adPlacements: INITIAL_ADMIN_STATE.adPlacements.map(place => ({ ...place, weeklyPrice: 100 })) };
  const approved = approveDemoAd(priced, ad);
  assert.equal(approved.partnerAds[0].status, 'approved');
  assert.equal(approved.partnerAds[0].charge, 100);
  assert.equal(demoAdPrice('PLACE-HOME', 4, 'whole', 100), 180);
  assert.equal(demoAdPrice('PLACE-STRIP', 2, 'shared', 100), 50);
  assert.equal(demoUnusedAdCredit(100, 3), 43);
  assert.equal(demoAdVisible(approved, approved.partnerAds[0]), true);
  const nextPartner = { ...approved.partners[0], id: 'PRT-NEW', businessName: 'OTHER SAMPLE PARTNER' };
  const nextAd = { ...ad, id: 'AD-02', partnerId: nextPartner.id, partnerName: nextPartner.businessName, shareMode: 'whole' };
  const full = approveDemoAd({ ...approved, partners: [...approved.partners, nextPartner], partnerAds: [nextAd, ...approved.partnerAds] }, nextAd);
  assert.equal(full.partnerAds[0].status, 'waitlisted');
  assert.equal(approveDemoAd(priced, { ...ad, position: 1 }), priced);
});

test('campaign use cannot exceed its budget', () => {
  const campaign = { id: 'C-1', code: 'TEST', kind: 'coupon', discount: 100, budget: 150, spent: 100, active: true };
  const state = { ...INITIAL_ADMIN_STATE, campaigns: [campaign] };
  assert.equal(recordDemoCampaignUse(state, campaign, 51), state);
  const result = recordDemoCampaignUse(state, campaign, 50);
  assert.equal(result.campaigns[0].spent, 150);
  assert.equal(result.campaigns[0].active, false);
});

test('camp registration respects capacity and promotes waitlist after cancellation', () => {
  const camp = { ...INITIAL_ADMIN_STATE.camps[0], capacity: 1, registeredCount: 0 };
  const state = { ...INITIAL_ADMIN_STATE, camps: [camp], campRegistrations: [] };
  const first = registerDemoCampAttendee(state, camp.id, 'First');
  const second = registerDemoCampAttendee(first, camp.id, 'Second');
  assert.equal(second.camps[0].registeredCount, 1);
  assert.equal(second.campRegistrations[0].status, 'waitlisted');
  const result = changeDemoCampAttendance(second, second.campRegistrations[1].id, 'cancelled');
  assert.equal(result.campRegistrations[0].status, 'joined');
  assert.equal(result.camps[0].registeredCount, 1);
});
