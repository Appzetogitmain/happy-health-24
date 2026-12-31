import assert from 'node:assert/strict';
import http from 'node:http';
import { test } from 'node:test';

process.env.NODE_ENV = 'test';
process.env.DOTENV_CONFIG_PATH = './__no_such_env_file__';

const {
  PHARMACY_PICKUP_HANDSHAKE,
  canTransitionJob,
  generateHandshakeCode,
  hashHandshakeCode,
  verifyHandshakeCode,
} = await import('../dist/modules/jobs/handshakes.js');
const {
  canTransitionAppointment,
  canTransitionLab,
  canTransitionPharmacy,
  canTransitionTrip,
  completesLabBooking,
  completesPharmacyBooking,
  completesTripBooking,
} = await import('../dist/modules/services/transitions.js');

test('4-digit handshakes are bound to job, stage, and assignmentVersion', () => {
  const code = generateHandshakeCode();
  assert.match(code, /^\d{4}$/);
  const hash = hashHandshakeCode('job1', 'pickup', 2, code);
  assert.equal(verifyHandshakeCode('job1', 'pickup', 2, code, hash), true);
  assert.equal(verifyHandshakeCode('job1', 'pickup', 3, code, hash), false);
  assert.equal(verifyHandshakeCode('job1', 'drop', 2, code, hash), false);
  assert.equal(PHARMACY_PICKUP_HANDSHAKE.issuerContext, 'partner');
  assert.equal(PHARMACY_PICKUP_HANDSHAKE.verifierContext, 'rider');
});

test('orthogonal transitions enforce pickup!=delivery, report-gated lab, and boarding!=trip complete', () => {
  assert.equal(canTransitionJob('offered', 'accepted'), true);
  assert.equal(canTransitionJob('completed', 'in_progress'), false);

  assert.equal(canTransitionAppointment('scheduled', 'completed'), false);
  assert.equal(canTransitionAppointment('in_consultation', 'completed'), true);

  assert.equal(canTransitionPharmacy('assigned', 'picked_up'), true);
  assert.equal(completesPharmacyBooking('picked_up'), false);
  assert.equal(completesPharmacyBooking('delivered'), true);
  assert.equal(completesPharmacyBooking('self_picked_up'), true);

  assert.equal(completesLabBooking('collected'), false);
  assert.equal(completesLabBooking('received_at_lab'), false);
  assert.equal(completesLabBooking('report_published'), true);
  assert.equal(canTransitionLab('collected', 'report_published'), false);

  assert.equal(completesTripBooking('boarded'), false);
  assert.equal(completesTripBooking('dropped'), false);
  assert.equal(completesTripBooking('completed'), true);
  assert.equal(canTransitionTrip('boarded', 'completed'), false);
});

test('C7 and C8 protected endpoints fail closed without authentication', async () => {
  const { createApp } = await import('../dist/app.js');
  const server = http.createServer(createApp());
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  try {
    const port = server.address().port;
    const events = await fetch(`http://127.0.0.1:${port}/api/v1/events`);
    assert.equal(events.status, 401);

    const sos = await fetch(`http://127.0.0.1:${port}/api/v1/sos`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{}',
    });
    assert.equal(sos.status, 401);

    const trip = await fetch(`http://127.0.0.1:${port}/api/v1/trips`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{}',
    });
    assert.equal(trip.status, 401);
  } finally {
    await new Promise(resolve => server.close(resolve));
  }
});
