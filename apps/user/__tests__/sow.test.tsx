import fs from './readSource';
import { navigationRef } from '../src/navigation/RootNavigator';
import { allDoses, chart, dueOn } from '../src/data/vaccines';
import { specialities, doctors, groupsOf, tests } from '../src/data/catalog';
import { isDark } from '@shared/theme';
import { finished, open, press, pressStart, savedDemo, screen, setUpFakeApp, type, wait } from './helpers';
import ReactTestRenderer from 'react-test-renderer';

/** Rules written in the User SOW. The module is named in each test. */
setUpFakeApp();
const go = async (name: string, params?: object) => {
  await ReactTestRenderer.act(async () => (navigationRef as unknown as { navigate: (n: string, p?: object) => void }).navigate(name, params));
  await wait(400);
};

it('Module 2: keeps the five-tab menu on inner pages, but not in a call', async () => {
  await open(finished);
  await go('LegalText', { doc: 'Terms of use' });
  expect(screen()).toMatch(/HomeBookingsLockerAlertsAccount$/);
  await press('Bookings');
  expect(screen()).toContain('My bookings');
  await go('VideoCall', { id: 'HH-20418' });
  expect(screen()).not.toMatch(/HomeBookingsLockerAlertsAccount$/);
});

it('Module 1: dark theme and senior mode work at once and keep the page open', async () => {
  await open(finished);
  await go('Preferences');
  await press('Dark');
  expect(isDark()).toBe(true);
  expect(screen()).toContain('Senior mode');
  await press('Light');
  expect(isDark()).toBe(false);
  await press('Home');
  await press('Large text and high contrast: Large text');
  expect(await savedDemo()).toMatchObject({ contrast: true, textScale: 1.24 });
});

it('Every service: asks Self, Family or Other, and needs details for Other', async () => {
  await open(finished);
  await go('Checkout', { doctorId: 'meera', mode: 'video', day: '2026-12-19', time: '10:00 am' });
  await pressStart('+Other');
  await press('Pay and book');
  expect(screen()).toContain('Enter the age in years');
  await type('Patient name', 'ramila ben');
  await type('Age', '71');
  await press('Female');
  await type('Contact number', '9825055578');
  await press('Pay and book');
  expect((await savedDemo()).bookings[0]).toMatchObject({ patient: 'RAMILA BEN', patientInfo: { age: '71', gender: 'Female', phone: '9825055578' } });
});

it('Module 2: the family switcher on Home sets who new bookings are for', async () => {
  await open(finished);
  await pressStart('For Myself');
  await pressStart('Sushila');
  await go('LabCheckout', { tests: ['cbc'], labId: 'citypath', atHome: true, day: '2026-12-19', time: '7:00 to 8:00 am' });
  await press('Pay ₹320');
  expect((await savedDemo()).bookings[0].patient).toBe('Sushila');
});

it('Module 3: makes a schedule from the date of birth, up to 16 years, and marks doses', async () => {
  expect(chart[chart.length - 1]!.age).toBe('16 years');
  expect([dueOn('2026-01-31', { months: 1 }), dueOn('2026-12-01', { weeks: 6 }), dueOn('2024-02-29', { months: 12 })]).toEqual(['2026-02-28', '2027-01-12', '2025-02-28']);
  expect(allDoses).toBeGreaterThan(30);
  await open(finished);
  await go('Vaccination');
  await press('Add child');
  await type('Child’s name', 'diya shah');
  await type('Date of birth', '01122026');
  await press('Make the schedule');
  expect(screen()).toContain('DIYA SHAH');
  await pressStart('BCG');
  expect((await savedDemo()).children[1]).toMatchObject({ dob: '2026-12-01', done: ['Birth|BCG'] });
});

it('Module 6: offers the discounted warehouse in 1 to 2 days', async () => {
  await open(finished);
  await go('UploadRx');
  expect(screen()).toContain('tie-up warehouse');
});

it('Module 9: has every pillar and speciality, each with a registration number', () => {
  expect(specialities.length).toBeGreaterThanOrEqual(60);
  expect(groupsOf('Allopathy')).toHaveLength(7);
  for (const s of specialities) {
    expect(doctors.some(d => d.speciality === s.id && /\d{5}$/.test(d.reg))).toBe(true);
  }
  expect(new Set(doctors.map(d => d.id)).size).toBe(doctors.length);
});

it('Module 10: opens and closes lab sections, histopathology included', async () => {
  await open(finished);
  await go('LabHome');
  expect(screen()).not.toContain('Pap smear');
  await press('Histopathology and cytopathology');
  expect(screen()).toContain('Pap smear');
  expect(new Set(tests.map(t => t.id)).size).toBe(tests.length);
});

it('Module 19: books an ambulance for later, to an address typed by hand', async () => {
  await open(finished);
  await go('AmbulanceBook');
  await type('Attendant’s mobile number', '9825055578');
  await press('Change');
  await press('Another address');
  await type('Drop address', 'sterling hospital, race course');
  await pressStart('Schedule');
  await press('11:00 am');
  await press('Book AC with oxygen, ₹1,040');
  expect(screen()).toContain('Booked for Tomorrow, 11:00 am');
  expect((await savedDemo()).bookings[0]).toMatchObject({ text: 'STERLING HOSPITAL, RACE COURSE', step: 1, day: '2026-12-19' });
});

it('has none of the business rules we once made up', () => {
  expect(fs()).not.toMatch(/Platform fee|PLATFORM_FEE|₹299|2 hours before|within 10 minutes|tomorrow, 2 pm|working days|places left/);
});
