import { freeTimes } from '../src/data/catalog';
import { billTotal, cancelBooking, cartTotal, doctorBill, finishVisit, freshen, seedDemo, shareRecords } from '../src/store/demo';
import { inr, isoDay, minutes } from '../src/utils/format';
import { i18n, isTranslated, languages, setLanguage } from '@shared/i18n';
import { en } from '@shared/i18n/en';
import { gu } from '@shared/i18n/gu';
import { hi } from '@shared/i18n/hi';
import { nextRoute } from '../src/navigation/routes';
import { emptySession, type Session } from '../src/store/session';
import { cleanPhone, formatPhone, isEmail, isName, isPhone, maskDate, parseBirthDate } from '../src/utils/validate';

describe('mobile number', () => {
  it('accepts the ways people type or paste it', () => {
    for (const text of ['98250 55512', '+91 98250-55512', '09825055512', '919825055512']) {
      expect(cleanPhone(text)).toBe('9825055512');
    }
  });
  it('keeps a number that itself starts with 91', () => {
    expect(cleanPhone('9198250555')).toBe('9198250555');
  });
  it('checks length and first digit', () => {
    expect(isPhone('9825055512')).toBe(true);
    expect(isPhone('5825055512')).toBe(false);
    expect(isPhone('982505551')).toBe(false);
    expect(formatPhone('9825055512')).toBe('98250 55512');
  });
});

describe('date of birth', () => {
  const today = new Date(2026, 11, 18);
  it('adds separators while typing, and allows deleting', () => {
    expect(maskDate('1408')).toBe('14 / 08');
    expect(maskDate('14081962')).toBe('14 / 08 / 1962');
    expect(maskDate('14 / 0')).toBe('14 / 0');
  });
  it('accepts only real past dates', () => {
    expect(parseBirthDate('14 / 08 / 1962', today)).toBe('1962-08-14');
    expect(parseBirthDate('29 / 02 / 2024', today)).toBe('2024-02-29');
    expect(parseBirthDate('29 / 02 / 2023', today)).toBeNull();
    expect(parseBirthDate('31 / 04 / 1990', today)).toBeNull();
    expect(parseBirthDate('19 / 12 / 2026', today)).toBeNull();
    expect(parseBirthDate('01 / 01 / 1890', today)).toBeNull();
    expect(parseBirthDate('14 / 08', today)).toBeNull();
  });
});

it('checks name and email', () => {
  expect(isName('MAHESH PATEL')).toBe(true);
  expect(isName('  ')).toBe(false);
  expect(isEmail('a@b.in')).toBe(true);
  expect(isEmail('a@b')).toBe(false);
});

it('setup continues from the first unfinished step', () => {
  const s: Session = { ...emptySession };
  const steps: string[] = [nextRoute(s)];
  const add = (change: Partial<Session>) => {
    Object.assign(s, change);
    steps.push(nextRoute(s));
  };
  add({ language: 'gu' });
  add({ introSeen: true });
  add({ phone: '9825055512', verified: true });
  add({
    consent: { terms: true, shareWithProviders: true, adult: true, whatsapp: false, offers: false, agreedAt: '', version: 1 },
  });
  add({ profile: { name: 'A B', dob: '1962-08-14', gender: 'male', conditions: [] } });
  add({ permissionsSeen: true });
  add({ unlock: { biometric: false, pin: false } });
  expect(steps).toEqual(['Language', 'Intro', 'Login', 'Consent', 'ProfileSetup', 'Permissions', 'QuickUnlock', 'Main']);
});

describe('languages', () => {
  it('lists English and the 22 scheduled languages once each', () => {
    expect(languages).toHaveLength(23);
    expect(new Set(languages.map(l => l.code)).size).toBe(23);
  });
  it('never shows unreviewed consent text', () => {
    expect(hi).not.toHaveProperty('consent');
    expect(gu).not.toHaveProperty('consent');
    setLanguage('hi');
    expect(i18n.t('login.getCode')).toBe(hi.login?.getCode);
    expect(i18n.t('consent.terms')).toBe(en.consent.terms);
    setLanguage('en');
  });
  it('falls back to English for languages still being translated', () => {
    expect(isTranslated('ta')).toBe(false);
    setLanguage('ta');
    expect(i18n.t('common.continue')).toBe('Continue');
    setLanguage('en');
  });
  it('keeps the same placeholders in every translation', () => {
    const marks = (s: string) => (s.match(/{{\w+}}/g) ?? []).sort().join();
    const walk = (a: Record<string, any>, b: Record<string, any>, path: string) => {
      for (const key of Object.keys(b)) {
        expect(a).toHaveProperty(key);
        if (typeof b[key] === 'string') {
          expect([path + key, marks(b[key])]).toEqual([path + key, marks(a[key])]);
        } else {
          walk(a[key], b[key], `${path}${key}.`);
        }
      }
    };
    walk(en, hi, '');
    walk(en, gu, '');
  });
});

describe('money and bookings', () => {
  const now = new Date(2026, 11, 18, 9, 0);
  it('writes rupees the Indian way', () => {
    expect([inr(600), inr(629.5), inr(1499), inr(150000), inr(12345678), inr(0)]).toEqual(['₹600', '₹629.50', '₹1,499', '₹1,50,000', '₹1,23,45,678', '₹0']);
  });
  it('charges the patient the doctor’s fee and nothing else', () => {
    expect(doctorBill(600)).toEqual([['Consultation fee', 600]]);
    expect(billTotal(doctorBill(600))).toBe(600);
  });
  it('hides times that have passed today', () => {
    expect(freeTimes('clinic', 0, new Date(2026, 11, 18, 16, 50))).toEqual(['5:30 pm', '5:45 pm', '6:15 pm', '6:30 pm']);
    expect(freeTimes('clinic', 0, new Date(2026, 11, 18, 22, 0))).toEqual([]);
    expect(freeTimes('clinic', 1, new Date(2026, 11, 18, 22, 0))).toHaveLength(12);
  });
  it('crosses months and years when counting days', () => {
    expect(isoDay(20, now)).toBe('2027-01-07');
  });
  it('refunds once, and never a finished or cash booking', () => {
    const d = seedDemo(now);
    const once = cancelBooking(d, 'HH-20418');
    expect(once.bookings[0]).toMatchObject({ status: 'cancelled', refund: 600 });
    expect(cancelBooking(once, 'HH-20418')).toBe(once);
    expect(cancelBooking(d, 'HH-20352')).toBe(d);
    expect(cancelBooking(d, 'HH-20411').bookings[1]!.refund).toBeUndefined();
  });
  it('files one prescription however often a visit is ended', () => {
    const d = finishVisit(seedDemo(now), 'HH-20418');
    expect(d.shares).toEqual([]);
    expect(finishVisit(d, 'HH-20418')).toBe(d);
  });
  it('prices a cart at the chosen shop, with generics', () => {
    const cart = { glycomet: 2, vitd: 1 };
    expect(cartTotal({ cart, generics: [], shopId: 'shree' })).toBe(142 * 2 + 80);
    expect(cartTotal({ cart, generics: ['glycomet'], shopId: 'arogya' })).toBe(Math.round(98 * 1.06) * 2 + Math.round(80 * 1.06));
  });
  it('replaces old access when sharing again with the same doctor', () => {
    const d = shareRecords(seedDemo(now), 'DR. MEERA SHAH', 'priya', ['lipid'], 'for 24 hours');
    expect(d.shares).toHaveLength(1);
    expect(d.shares[0]!.records).toEqual(['lipid']);
  });
});

it('reads the start of a time window, and dates an early visit today', () => {
  expect([minutes('4:00 to 6:00 pm'), minutes('9:00 to 11:00 am'), minutes('12:00 to 2:00 pm'), minutes('5:30 pm')]).toEqual([960, 540, 720, 1050]);
  const d = seedDemo();
  const b = d.bookings.find(x => x.id === 'HH-20407')!; // planned for tomorrow
  expect(finishVisit(d, b.id).bookings.find(x => x.id === b.id)!.day).toBe(isoDay());
});

it('brings old open sample bookings to today and leaves finished ones alone', () => {
  const d = freshen(seedDemo(new Date(2026, 11, 18, 9, 0)), '2026-12-25');
  expect(d.bookings.filter(b => b.status === 'confirmed').every(b => b.day === '2026-12-25')).toBe(true);
  expect(d.bookings.find(b => b.id === 'HH-20352')!.day).toBe('2026-12-08');
});
