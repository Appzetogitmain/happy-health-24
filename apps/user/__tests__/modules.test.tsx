import { launchImageLibraryAsync } from 'expo-image-picker';
import ReactTestRenderer from 'react-test-renderer';
import { navigationRef } from '../src/navigation/RootNavigator';
import { needsRx, oxygenNeed, pickOffer, serviceBill, serviceOf } from '../src/data/services';
import { bloodGroups, donorsFor, findHospitals, hospitalList, premium } from '../src/data/directory';
import { daysUntil } from '../src/screens/MediclaimArea';
import { within } from '../src/screens/ResellArea';
import { addBooking, advanceService, canDonate, donorRestsUntil, refundFor, seedDemo } from '../src/store/demo';
import { finished, open, press, pressStart, savedDemo, screen, setUpFakeApp, tick, type, wait } from './helpers';

setUpFakeApp();
beforeEach(() => {
  (launchImageLibraryAsync as jest.Mock).mockResolvedValue({ assets: [{ uri: 'file:///photo.jpg' }] });
});
const go = async (name: string, params?: object) => {
  await ReactTestRenderer.act(async () => (navigationRef as unknown as { navigate: (n: string, p?: object) => void }).navigate(name, params));
  await wait(400);
};

describe('rules', () => {
  it('Module 7: rests donors 90 or 120 days and checks who may donate', () => {
    const base = { group: 'O+', available: true, last: '2026-12-01' };
    expect(donorRestsUntil({ ...base, gender: 'Male' })).toBe('2027-03-01');
    expect(donorRestsUntil({ ...base, gender: 'Female' })).toBe('2027-03-31');
    expect(donorRestsUntil({ ...base, gender: 'Male', last: '2026-01-01' })).toBeNull();
    expect([canDonate(18, 45, 12.5), canDonate(17, 60, 14), canDonate(66, 60, 14), canDonate(30, 44.9, 14), canDonate(30, 60, 12.4)]).toEqual([true, false, false, false, false]);
  });
  it('Module 7: only offers donors whose red cells the patient can take', () => {
    expect(donorsFor('O-')).toEqual(['O-']);
    expect(donorsFor('AB+')).toHaveLength(8);
    for (const g of bloodGroups) {
      expect(donorsFor(g)).toContain(g);
      expect(donorsFor(g)).toContain('O-');
      if (g.endsWith('-')) {
        expect(donorsFor(g).every(x => x.endsWith('-'))).toBe(true);
      }
    }
  });
  it('Module 12: works out oxygen as the SOW table does', () => {
    const at2 = oxygenNeed(2, 24);
    expect(at2.perDay).toBe(2880);
    expect(at2.sizes.map(x => x.hours)).toEqual([12.5, 37.5, 58.3]); // SOW: about 12.5 h and 58 h at 2 LPM
    expect(oxygenNeed(5, 24).sizes[2]!.hours).toBe(23.3); // SOW: about 23 h at 5 LPM
  });
  it('Module 12 and 18: shows rent and deposit apart, and returns only the deposit', () => {
    const s = serviceOf('equipment');
    const c = s.categories.find(x => x.id === 'rent')!;
    const choice = pickOffer(c, pickOffer(c, { offers: [], period: 1 }, 'bed'), 'walker');
    const bill = serviceBill(s, c, choice);
    expect(bill).toEqual([['HOSPITAL BED, FOWLER, 1 week', 700], ['WALKER, 1 week', 80], ['Refundable deposit', 5500]]);
    const [d, b] = addBooking(seedDemo(), { kind: 'service', title: 'X', text: '', day: '2026-12-19', time: '', patient: 'Myself', bill, pay: 'UPI', paid: 1570, service: { id: 'equipment', providerId: 'p', category: 'rent', way: '', deposit: 5500 } });
    expect(refundFor(b)).toBe(1570); // cancelled early: only what was paid
    let out = d;
    for (let i = 0; i < 9; i++) {
      out = advanceService(out, b.id, 5);
    }
    expect(out.bookings[0]).toMatchObject({ status: 'completed', refund: 5500, step: 5 });
  });
  it('Module 21: prices a home ICU only once something is chosen, with setup, deposit and GST', () => {
    const s = serviceOf('homeicu');
    const c = s.categories[0]!;
    expect(serviceBill(s, c, { offers: [], period: 2 })).toEqual([]);
    const bill = serviceBill(s, c, { offers: ['bed', 'n12'], period: 2 });
    expect(bill.map(([k]) => k)).toEqual(['Motorised ICU bed', '12-hour shift', 'Installation', 'Refundable deposit', 'GST, sample rate']);
    expect(bill[4]![1]).toBe(Math.round((8500 + 48000 + 2500) * 0.18)); // no GST on the deposit
  });
  it('Module 13: needs a prescription for medical work only', () => {
    const s = serviceOf('nursing');
    const [nurse, caretaker] = s.categories;
    const none = { offers: [], period: 2 };
    expect(needsRx(s, nurse!, none, ['Injections'])).toBe(true);
    expect(needsRx(s, nurse!, none, ['Checking BP, sugar, oxygen and temperature'])).toBe(false);
    expect(needsRx(s, caretaker!, none, ['Company and supervision'])).toBe(false);
  });
  it('Module 14: counts every session of a package before it ends', () => {
    let [d] = addBooking(seedDemo(), { kind: 'service', title: 'X', text: '', day: '2026-12-19', time: '', patient: 'Myself', bill: [], pay: 'UPI', service: { id: 'rehab', providerId: 'p', category: 'neuro', way: '', sessions: { total: 7, done: 0 } } });
    const id = d.bookings[0]!.id;
    let moves = 0;
    while (d.bookings[0]!.status === 'confirmed' && moves < 99) {
      d = advanceService(d, id, 4, 'Progress');
      moves += 1;
    }
    expect(d.bookings[0]!.service!.sessions).toEqual({ total: 7, done: 7 });
    expect(moves).toBe(1 + 7 * 2);
    expect(d.records.filter(r => r.id === `srv-${id}`)).toHaveLength(1);
  });
  it('Modules 15 and 17: finds hospitals by any mix of place, name and service', () => {
    expect(findHospitals(hospitalList, 'dialysis anand')).toHaveLength(1);
    expect(findHospitals(hospitalList, 'karjan')).toHaveLength(1);
    expect(findHospitals(hospitalList, '', { kind: 'NGO' })).toHaveLength(2);
    expect(findHospitals(hospitalList, 'oncology', { district: 'ANAND' })).toEqual([]);
  });
  it('Module 16: counts days to the end of a policy and adds GST apart', () => {
    expect([daysUntil('02 / 02 / 2027', '2026-12-19'), daysUntil('31 / 02 / 2027', '2026-12-19'), daysUntil('02 / 20', '2026-12-19')]).toEqual([45, null, null]);
    expect(premium(10000)).toEqual({ base: 10000, gst: 1800, total: 11800 });
  });
  it('Module 18: filters used items by distance, nearest first', () => {
    const all = seedDemo().listings;
    expect(within(all, '5').map(x => x.name)).toEqual(['WHEELCHAIR']);
    expect(within(all, 'all')).toHaveLength(4);
  });
});

it('Module 7: asks banks and donors for blood, only with the doctor’s slip', async () => {
  await open(finished);
  await press('Require blood');
  expect(screen()).toContain('Buying or selling human blood is a crime');
  await press('I need blood');
  await press('O-');
  await type('Hospital', 'city hospital');
  await press('Ask blood banks and donors');
  expect((await savedDemo())?.bookings[0].kind).not.toBe('blood');
  await press('Gallery');
  await press('Ask blood banks and donors');
  expect(screen()).toContain('no donor or blood bank was alerted');
  expect(screen()).toContain('Donor 1, O-');
  expect(screen()).not.toContain('Donor 3, O+');
  await press('Chat');
  expect(screen()).toContain('Buying or selling human blood is a crime');
});

it('Module 7: joins the donors, and is hidden after giving blood', async () => {
  await open(finished);
  await go('BloodDonor');
  await press('B+');
  await type('Weight in kg', '44');
  await type('Haemoglobin, g/dL', '13');
  await press('Join the donors');
  expect(screen()).toContain('You cannot donate now');
  await type('Weight in kg', '70');
  await press('Join the donors');
  await press('I gave blood today');
  expect(screen()).toContain('Hidden from requests until 18 Mar 2027');
});

it('Module 16: moves a policy and files the certificate', async () => {
  await open(finished);
  await go('PolicyForm', { kind: 'move' });
  await type('Policy number', 'abc12345');
  await type('Insurer now', 'old insurer');
  await type('Policy ends on', '10012027');
  expect(screen()).toContain('Only 23 days are left');
  await press('None');
  await press('Gallery');
  await tick('These details are true');
  await press('See offers');
  await press('Pay ₹16,756');
  await press('Insurer checks');
  await press('Policy issued');
  const d = await savedDemo();
  expect(d.bookings[0]).toMatchObject({ kind: 'policy', status: 'completed' });
  expect(d.records[0]).toMatchObject({ type: 'insurance', title: 'Health policy certificate' });
});

it('Module 18: lists an own item and buys one from someone else', async () => {
  await open(finished);
  await go('ResellAdd');
  await press('Gallery');
  await type('Equipment name', 'crutches');
  await type('Details and how long it was used', 'Pair, 2 months');
  await press('Good');
  await type('Price, ₹', '400');
  await tick('This is my own used item');
  await press('List my item');
  expect((await savedDemo()).listings[0]).toMatchObject({ name: 'CRUTCHES', mine: true, price: 400 });
  await go('ResellItem', { id: 'l1' });
  await pressStart('Book a mini-truck');
  await press('Pay ₹3,520'); // 3200 + 250 + 3.2 km at 22
  await press('Collected from the seller');
  await press('Delivered to you');
  const d = await savedDemo();
  expect(d.bookings[0]).toMatchObject({ kind: 'resale', status: 'completed' });
  expect(d.listings.find((x: { id: string }) => x.id === 'l1').sold).toBe(true);
});

it('Module 19: books a Shavvahini', async () => {
  await open(finished);
  await go('AmbulanceBook', { hearse: true });
  expect(screen()).toContain('Who has passed away?');
  expect(screen()).not.toContain('What does the patient need?');
  expect(screen()).not.toContain('MyselfSelf');
  await type('Name', 'ramanbhai patel');
  await type('Age', '81');
  await press('Male');
  await type('Attendant’s mobile number', '9825055578');
  await press('Book Shavvahini, ₹1,335');
  await wait(9000);
  expect((await savedDemo()).bookings[0]).toMatchObject({ kind: 'ambulance', title: 'Shavvahini' });
});

it('finds any service from search', async () => {
  await open(finished);
  await go('Search');
  await type('Doctor, medicine, test or problem', 'dialysis');
  await press('Dialysis');
  expect(screen()).toContain('JEEVAN DIALYSIS CENTRE');
});
