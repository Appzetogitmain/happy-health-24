import ReactTestRenderer from 'react-test-renderer';
import { finished, open, press, pressStart, root, savedDemo, screen, tick, type, setUpFakeApp, wait } from './helpers';

setUpFakeApp();

it('books a video visit, joins it, gets the prescription and rates it', async () => {
  await open(finished);
  await press('Doctors');
  await pressStart('Heart3 doctors');
  expect(screen()).toContain('3 doctors');
  await press('DR. NISHA PATEL');
  await pressStart('Audio');
  await press('6:15 pm');
  await press('Continue');
  expect(screen()).toContain('₹400'); // the doctor's fee, with nothing added
  await pressStart('Sushila');
  await type('What is the problem?', 'Chest feels heavy');
  await press('Pay and book');
  expect(screen()).toContain('Booking confirmed');
  let b = (await savedDemo()).bookings[0];
  expect(b).toMatchObject({ doctorId: 'nisha', mode: 'audio', time: '6:15 pm', patient: 'Sushila', status: 'confirmed', reason: 'Chest feels heavy' });

  await press('View booking');
  await press('Join call');
  await tick('I agree to an online consultation');
  await press('Join call');
  expect(screen()).toContain('15-minute audio consultation');
  await press('End call');
  expect(screen()).toContain('Sample prescription');
  await press('Rate visit');
  await press('4 stars');
  await press('Send rating');
  const d = await savedDemo();
  b = d.bookings.find((x: { id: string }) => x.id === b.id);
  expect(b).toMatchObject({ status: 'completed', rating: 4 });
  expect(d.records[0]).toMatchObject({ type: 'prescription', from: 'DR. NISHA PATEL', patient: 'Sushila' });
});

it('moves and then cancels a visit, with a refund', async () => {
  await open(finished);
  await press('Bookings');
  expect(screen()).toContain('Upcoming 4');
  await press('Reschedule', 800, true);
  await press('11:00 am');
  await pressStart('Move to Tomorrow');
  expect((await savedDemo()).bookings.find((x: { id: string }) => x.id === 'HH-20418')).toMatchObject({ day: '2026-12-19', time: '11:00 am' });
  await pressStart('DR. MEERA SHAH');
  await pressStart('Cancel booking');
  await pressStart('Feeling better');
  await press('Cancel booking');
  expect(screen()).toContain('Refund of ₹600 started');
  expect(screen()).toContain('Upcoming 3');
  expect((await savedDemo()).bookings.find((x: { id: string }) => x.id === 'HH-20418')).toMatchObject({ status: 'cancelled', refund: 600 });
});

it('asks for a prescription before a prescription medicine can be ordered', async () => {
  await open(finished);
  await press('Medicines');
  await press('Add', 800, true);
  await press('View cart');
  expect(screen()).toContain('Prescription needed');
  await expect(pressStart('Place order')).rejects.toThrow('No row');
  await press('Add prescription to order');

  // The locker is closed, so it asks for a new PIN first, twice.
  await press('Health Locker');
  expect(screen()).toContain('Create a 4-digit PIN');
  for (const k of '24682468') {
    await press(k, 50);
  }
  await wait(800);
  await press('Health Locker');
  expect(screen()).toContain('Prescription by DR. MEERA SHAH');
  await press('Continue');
  await pressStart('Place order');
  const d = await savedDemo();
  expect(d.cart).toEqual({});
  expect(d.bookings[0]).toMatchObject({ kind: 'medicine', step: 1 });
  await press('Pack it');
  await press('Rider picks up');
  await press('Delivered');
  expect((await savedDemo()).bookings[0].status).toBe('completed');
  await press('Report an issue');
  await type('Tell us more', 'One strip is missing');
  await press('Submit');
  expect(screen()).toContain('We are checking with the provider');
});

it('compares pharmacy prices and saves with a generic', async () => {
  await open(finished);
  await press('Medicines');
  await press('Upload');
  await press('Health Locker');
  for (const k of '11111111') {
    await press(k, 50);
  }
  await wait(800);
  await press('Health Locker');
  await press('Continue');
  for (let i = 0; i < 4; i++) {
    await wait(1000);
  }
  expect(screen()).toContain('4 of 4 nearby shops have replied');
  expect(screen()).toContain('₹612');
  const cheapest = root().findAll(n => n.props.title === 'Choose')[0]!;
  await ReactTestRenderer.act(async () => cheapest.props.onPress());
  await wait(800);
  expect(screen()).toContain('Place order, ₹612');
  await press('See');
  await press('Choose generic');
  await press('Choose generic').catch(() => {});
  const d = await savedDemo();
  expect(d.generics.sort()).toEqual(['atorva', 'glycomet']);
  await pressStart('Continue, ₹554'); // 612 - 44 - 14
  expect(screen()).toContain('Place order, ₹554');
});
