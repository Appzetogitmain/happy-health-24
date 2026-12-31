import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { PhotoName, ServiceImageName } from '@shared/images';
import { medicineOf, shopOf, type Mode } from '../data/catalog';
import { dosesBefore, type Child } from '../data/vaccines';
import { clock, inr, isoDay, shortDate } from '../utils/format';
import { isUserApiConfigured } from '../lib/api';
import { useSession } from './session';

/**
 * Everything the demo remembers: bookings, cart, records, family and settings.
 * It stands in for the server. The functions below hold the rules, so they can be tested alone.
 */
export type Kind = 'doctor' | 'medicine' | 'lab' | 'ambulance' | 'camp' | 'service' | 'blood' | 'policy' | 'resale';
export type Status = 'confirmed' | 'completed' | 'cancelled';
export type BillLine = readonly [label: string, amount: number];
export type Booking = {
  id: string;
  kind: Kind;
  mode?: Mode;
  doctorId?: string;
  title: string;
  text: string;
  photo?: PhotoName;
  image?: ServiceImageName;
  /** YYYY-MM-DD */
  day: string;
  time: string;
  patient: string;
  /** Filled for Other, and for every ambulance trip. */
  patientInfo?: PatientInfo;
  status: Status;
  /** How far the visit, delivery or trip has come. Each kind has its own steps. */
  step: number;
  bill: BillLine[];
  pay: string;
  code: string;
  endCode?: string;
  items?: string[];
  reason?: string;
  shared?: string[];
  files?: FileItem[];
  rating?: number;
  bookedAt: string;
  refund?: number;
  /** Filled when only an advance was paid. The rest is due at handover. */
  paid?: number;
  service?: ServicePart;
};
/** What a booking of kind `service` remembers beyond the usual. */
export type ServicePart = {
  id: string;
  providerId: string;
  category: string;
  way: string;
  tasks?: string[];
  answers?: Record<string, string>;
  repeat?: string;
  address?: string;
  deposit?: number;
  sessions?: { total: number; done: number };
  /** Selling the item back to the supplier who sold it. */
  buyback?: { step: 'asked' | 'quoted' | 'done'; price: number };
};
export type Donor = { group: string; gender: 'Male' | 'Female'; available: boolean; last: string | null };
export type Listing = {
  id: string;
  name: string;
  spec: string;
  condition: string;
  price: number;
  rent: boolean;
  district: string;
  km: number;
  mine: boolean;
  photo?: string;
  sold?: boolean;
};
/** Someone outside the family group. */
export type PatientInfo = { name: string; age?: string; gender?: string; phone?: string; need?: string };
export type FileItem = { uri: string; name: string; pdf: boolean };
export type Address = { id: string; label: string; line: string; pincode: string; landmark?: string; lift: boolean };
export type Member = { id: string; name: string; relation: string; photo?: PhotoName; status: 'active' | 'invited'; phone?: string };
export type RecordType = 'report' | 'prescription' | 'scan' | 'insurance' | 'other';
export type HealthRecord = {
  id: string;
  type: RecordType;
  title: string;
  from: string;
  day: string;
  patient: string;
  image: ServiceImageName;
  open?: 'LabReport' | 'Prescription';
  uri?: string;
  pdf?: boolean;
};
export type Share = { id: string; to: string; photo?: PhotoName; records: string[]; until: string };
export type Activity = { title: string; text: string; when: string; icon: 'share' | 'view' | 'stop' | 'add' };
export type Issue = {
  id: string;
  bookingId: string;
  reason: string;
  item?: string;
  text: string;
  amount: number;
  photo?: string;
  at: string;
  step: number;
  notes: string[];
};
export type Rx = { title: string; uri?: string; pdf?: boolean };
export type Demo = {
  seq: number;
  bookings: Booking[];
  cart: Record<string, number>;
  /** Medicines changed to their generic. */
  generics: string[];
  shopId: string;
  rx: Rx | null;
  labCart: string[];
  addresses: Address[];
  addressId: string;
  members: Member[];
  bookForEachOther: boolean;
  invite: 'open' | 'joined' | 'declined';
  records: HealthRecord[];
  shares: Share[];
  activity: Activity[];
  pin: string | null;
  refills: Record<string, boolean>;
  issues: Issue[];
  readAlerts: string[];
  children: Child[];
  /** Who the Home screen is set to. New bookings start with this person. */
  activePerson: string;
  textScale: number;
  contrast: boolean;
  theme: 'light' | 'dark' | 'phone';
  lowData: boolean;
  abha: string | null;
  donor: Donor | null;
  listings: Listing[];
};

/** Patients pay the doctor's fee only. The SOW takes the platform's share from the partner. */
export const doctorBill = (fee: number): BillLine[] => [['Consultation fee', fee]];
export const billTotal = (bill: readonly BillLine[]) => bill.reduce((sum, [, n]) => sum + n, 0);

export function emptyDemo(): Demo {
  return {
    seq: 1,
    bookings: [],
    cart: {},
    generics: [],
    shopId: '',
    rx: null,
    labCart: [],
    addresses: [],
    addressId: '',
    members: [],
    bookForEachOther: false,
    invite: 'open',
    records: [],
    shares: [],
    activity: [],
    pin: null,
    refills: {},
    issues: [],
    readAlerts: [],
    children: [],
    activePerson: 'Myself',
    textScale: 1,
    contrast: false,
    theme: 'light',
    lowData: false,
    abha: null,
    donor: null,
    listings: [],
  };
}

export function seedDemo(now = new Date()): Demo {
  const day = (n: number) => isoDay(n, now);
  // Keeps the sample video visit ahead of the clock, whatever time the app is first opened.
  const visitDay = now.getHours() < 16 ? 0 : 1;
  return {
    seq: 20419,
    bookings: [
      {
        id: 'HH-20418',
        kind: 'doctor',
        mode: 'video',
        doctorId: 'meera',
        title: 'DR. MEERA SHAH',
        text: 'Video consult',
        photo: 'priya',
        day: day(visitDay),
        time: '5:30 pm',
        patient: 'Myself',
        status: 'confirmed',
        step: 2,
        bill: doctorBill(600),
        pay: 'UPI',
        code: '2058',
        reason: 'Chest feels heavy on stairs',
        shared: ['ecg'],
        bookedAt: '2:42 pm',
      },
      {
        id: 'HH-20411',
        kind: 'medicine',
        title: 'SHREE MEDICAL STORE',
        text: '4 medicines',
        image: 'medicines',
        day: day(0),
        time: 'Arriving in 12 minutes',
        patient: 'Myself',
        status: 'confirmed',
        step: 3,
        bill: [['Medicines', 612]],
        pay: 'Cash on delivery',
        code: '7305',
        items: ['telma', 'glycomet', 'atorva', 'vitd'],
        bookedAt: '2:51 pm',
      },
      {
        id: 'HH-20409',
        kind: 'lab',
        title: 'CITY PATH LAB',
        text: 'Thyroid profile',
        image: 'lab',
        day: day(1),
        time: '7:00 to 8:00 am',
        patient: 'Sushila',
        status: 'confirmed',
        step: 1,
        bill: [['Thyroid profile', 450]],
        pay: 'UPI',
        code: '8140',
        items: ['thyroid'],
        bookedAt: '11:05 am',
      },
      {
        id: 'HH-20407',
        kind: 'doctor',
        mode: 'home',
        doctorId: 'rohan',
        title: 'DR. ROHAN MEHTA',
        text: 'Home visit',
        photo: 'rohan',
        day: day(1),
        time: '4:00 to 6:00 pm',
        patient: 'Sushila',
        status: 'confirmed',
        step: 2,
        bill: doctorBill(900),
        pay: 'UPI',
        code: '5371',
        endCode: '9026',
        bookedAt: '10:20 am',
      },
      {
        id: 'HH-20352',
        kind: 'doctor',
        mode: 'clinic',
        doctorId: 'meera',
        title: 'DR. MEERA SHAH',
        text: 'Clinic visit',
        photo: 'priya',
        day: day(-10),
        time: '11:30 am',
        patient: 'Myself',
        status: 'completed',
        step: 4,
        bill: doctorBill(700),
        pay: 'UPI',
        code: '4417',
        rating: 5,
        bookedAt: '9:10 am',
      },
      {
        id: 'HH-20340',
        kind: 'medicine',
        title: 'AROGYA CHEMIST',
        text: '2 medicines',
        image: 'medicines',
        day: day(-14),
        time: 'Delivered 6:10 pm',
        patient: 'Myself',
        status: 'completed',
        step: 4,
        bill: [['Medicines', 328]],
        pay: 'UPI',
        code: '1182',
        items: ['telma', 'glycomet'],
        bookedAt: '5:20 pm',
      },
      {
        id: 'HH-20318',
        kind: 'doctor',
        mode: 'audio',
        doctorId: 'nisha',
        title: 'DR. NISHA PATEL',
        text: 'Audio consult',
        photo: 'kavya',
        day: day(-20),
        time: '4:15 pm',
        patient: 'Sushila',
        status: 'cancelled',
        step: 0,
        bill: doctorBill(400),
        pay: 'UPI',
        code: '3304',
        refund: 400,
        bookedAt: '1:15 pm',
      },
    ],
    cart: {},
    generics: [],
    shopId: 'shree',
    rx: null,
    labCart: [],
    addresses: [
      {
        id: 'home',
        label: 'Home',
        line: '12 SHANTI NAGAR, KARELIBAUG, VADODARA',
        pincode: '390018',
        landmark: 'NEAR WATER TANK',
        lift: false,
      },
      { id: 'riya', label: "Riya's home", line: '4 GREEN PARK, ALKAPURI, VADODARA', pincode: '390007', lift: true },
    ],
    addressId: 'home',
    members: [
      { id: 'sushila', name: 'SUSHILA PATEL', relation: 'Wife', photo: 'woman', status: 'active' },
      { id: 'neel', name: 'NEEL PATEL', relation: 'Son', photo: 'imran', status: 'active' },
      { id: 'riya', name: 'RIYA SHAH', relation: 'Daughter', photo: 'kavya', status: 'active' },
      { id: 'karan', name: 'KARAN SHAH', relation: 'Son-in-law', photo: 'arjun', status: 'invited' },
    ],
    bookForEachOther: true,
    invite: 'open',
    records: [
      {
        id: 'lipid',
        type: 'report',
        title: 'Lipid profile',
        from: 'CITY PATH LAB',
        day: day(-4),
        patient: 'Myself',
        image: 'lab',
        open: 'LabReport',
      },
      { id: 'ecg', type: 'report', title: 'ECG report', from: 'HEARTCARE CLINIC', day: day(-6), patient: 'Myself', image: 'heart' },
      {
        id: 'rx1',
        type: 'prescription',
        title: 'Prescription',
        from: 'DR. MEERA SHAH',
        day: day(-10),
        patient: 'Myself',
        image: 'medicines',
        open: 'Prescription',
      },
      { id: 'chest', type: 'scan', title: 'Chest X-ray', from: 'CITY HOSPITAL', day: day(-31), patient: 'Myself', image: 'xray' },
      {
        id: 'discharge',
        type: 'other',
        title: 'Discharge summary',
        from: 'Uploaded by you',
        day: day(-46),
        patient: 'Myself',
        image: 'clipboard',
      },
      {
        id: 'policy',
        type: 'insurance',
        title: 'Health policy card',
        from: 'Uploaded by you',
        day: day(-120),
        patient: 'Myself',
        image: 'shield',
      },
    ],
    shares: [{ id: 's1', to: 'DR. MEERA SHAH', photo: 'priya', records: ['ecg'], until: 'until the visit ends' }],
    activity: [
      { title: 'DR. MEERA SHAH viewed ECG report', text: 'From HEARTCARE CLINIC', when: '2:50 pm', icon: 'view' },
      { title: 'You shared 1 record', text: 'With DR. MEERA SHAH', when: '2:41 pm', icon: 'share' },
      { title: 'CITY PATH LAB added a report', text: 'Lipid profile', when: shortDate(day(-4)), icon: 'add' },
      { title: 'Access ended', text: 'DR. ROHAN MEHTA, 3 records', when: shortDate(day(-10)), icon: 'stop' },
    ],
    pin: null,
    refills: { telma: true, glycomet: true, atorva: true },
    issues: [],
    readAlerts: [],
    children: [{ id: 'aarav', name: 'AARAV SHAH', dob: isoDay(-441, now), done: dosesBefore(isoDay(-441, now), day(0)) }],
    activePerson: 'Myself',
    textScale: 1,
    contrast: false,
    theme: 'light',
    lowData: false,
    abha: null,
    donor: null,
    listings: [
      {
        id: 'l1',
        name: 'WHEELCHAIR',
        spec: 'Folding, used for 4 months',
        condition: 'Good',
        price: 3200,
        rent: false,
        district: 'VADODARA',
        km: 3.2,
        mine: false,
      },
      {
        id: 'l2',
        name: 'HOSPITAL BED',
        spec: 'Two functions, with mattress',
        condition: 'Fair',
        price: 9500,
        rent: false,
        district: 'VADODARA',
        km: 11.4,
        mine: false,
      },
      {
        id: 'l3',
        name: 'NEBULIZER',
        spec: 'New mask and tube',
        condition: 'Like new',
        price: 900,
        rent: false,
        district: 'VADODARA',
        km: 24,
        mine: false,
      },
      {
        id: 'l4',
        name: 'OXYGEN CONCENTRATOR, 5 LPM',
        spec: '1,200 hours used. Price for one month',
        condition: 'Good',
        price: 2500,
        rent: true,
        district: 'VADODARA',
        km: 41,
        mine: false,
      },
    ],
  };
}

// ---------------------------------------------------------------- rules

/** Nobody runs the sample bookings, so ones still open from past days move to today when the app starts. */
export const freshen = (d: Demo, today = isoDay()): Demo => ({
  ...d,
  bookings: d.bookings.map(b => (b.status === 'confirmed' && b.day < today ? { ...b, day: today } : b)),
});

const digits = () => String(1000 + Math.floor(Math.random() * 9000));
export type NewBooking = Pick<Booking, 'kind' | 'title' | 'text' | 'day' | 'time' | 'patient' | 'bill' | 'pay'> & Partial<Booking>;

export function addBooking(d: Demo, b: NewBooking): [Demo, Booking] {
  const booking: Booking = { status: 'confirmed', step: 1, code: digits(), bookedAt: clock(), ...b, id: b.id ?? `HH-${d.seq}` };
  if (booking.mode === 'home') {
    booking.endCode = digits();
  }
  return [{ ...d, seq: d.seq + 1, bookings: [booking, ...d.bookings] }, booking];
}
export const changeBooking = (d: Demo, id: string, change: Partial<Booking>): Demo => ({
  ...d,
  bookings: d.bookings.map(b => (b.id === id ? { ...b, ...change } : b)),
});

/** Nothing was paid yet for cash bookings, so nothing comes back. */
export const refundFor = (b: Booking) => (b.pay.startsWith('Cash') ? 0 : b.paid ?? billTotal(b.bill));
export function cancelBooking(d: Demo, id: string): Demo {
  const b = d.bookings.find(x => x.id === id);
  // A finished or already cancelled booking must not be refunded again.
  return b && b.status === 'confirmed' ? changeBooking(d, id, { status: 'cancelled', refund: refundFor(b) || undefined }) : d;
}

/** Ends a consultation and files its prescription. Safe to call twice. */
export function finishVisit(d: Demo, id: string): Demo {
  const b = d.bookings.find(x => x.id === id);
  if (!b || b.status !== 'confirmed') {
    return d;
  }
  const record: HealthRecord = {
    id: `rx-${id}`,
    type: 'prescription',
    title: 'Prescription',
    from: b.title,
    day: isoDay(),
    patient: b.patient,
    image: 'medicines',
    open: 'Prescription',
  };
  const ended = d.shares.filter(s => s.to === b.title && s.until === 'until the visit ends');
  return {
    // A visit that took place early belongs to today, not to its planned day.
    ...changeBooking(d, id, { status: 'completed', step: 4, day: b.day > isoDay() ? isoDay() : b.day }),
    records: [record, ...d.records],
    shares: d.shares.filter(s => !ended.includes(s)),
    activity: ended.length ? [{ title: 'Access ended', text: b.title, when: clock(), icon: 'stop' as const }, ...d.activity] : d.activity,
  };
}

/** Moves a service to its next step. The last one returns the deposit and files the papers. */
export function advanceService(d: Demo, id: string, steps: number, report?: string): Demo {
  const b = d.bookings.find(x => x.id === id);
  if (!b || b.status !== 'confirmed' || !b.service) {
    return d;
  }
  const { sessions, deposit } = b.service;
  const next = b.step + 1;
  if (next < steps) {
    return changeBooking(d, id, { step: next });
  }
  // A package ends only after its last session. Until then each session starts again with new codes.
  if (sessions && sessions.done + 1 < sessions.total) {
    return changeBooking(d, id, {
      step: steps - 2,
      code: digits(),
      endCode: digits(),
      service: { ...b.service, sessions: { ...sessions, done: sessions.done + 1 } },
    });
  }
  const record: HealthRecord | undefined = report
    ? { id: `srv-${id}`, type: 'report', title: report, from: b.title, day: isoDay(), patient: b.patient, image: 'clipboard' }
    : undefined;
  return {
    ...changeBooking(d, id, {
      step: steps,
      status: 'completed',
      day: b.day > isoDay() ? isoDay() : b.day,
      refund: deposit || undefined,
      paid: undefined,
      service: sessions ? { ...b.service, sessions: { ...sessions, done: sessions.total } } : b.service,
    }),
    records: record ? [record, ...d.records] : d.records,
  };
}

/** Donors rest after giving blood: 90 days for men, 120 for women. Hidden from every search until then. */
export function donorRestsUntil(donor: Donor | null): string | null {
  if (!donor?.last) {
    return null;
  }
  const [y, m, day] = donor.last.split('-').map(Number);
  const until = isoDay(donor.gender === 'Female' ? 120 : 90, new Date(y!, m! - 1, day));
  return until > isoDay() ? until : null;
}
export const canDonate = (age: number, kg: number, hb: number) => age >= 18 && age <= 65 && kg >= 45 && hb >= 12.5;

export type CartLine = {
  id: string;
  name: string;
  pack: string;
  price: number;
  qty: number;
  rx: boolean;
  photo: PhotoName;
  image?: ServiceImageName;
};
/** Cart at the chosen shop's prices, with chosen generics. */
export function cartLines(d: Pick<Demo, 'cart' | 'generics' | 'shopId'>): CartLine[] {
  const { factor } = shopOf(d.shopId);
  return Object.entries(d.cart).map(([id, qty]) => {
    const m = medicineOf(id);
    const generic = d.generics.includes(id) ? m.generic : undefined;
    return {
      id,
      qty,
      name: generic?.name ?? m.name,
      pack: m.pack,
      price: Math.round((generic?.price ?? m.price) * factor),
      rx: !!m.rx,
      photo: m.photo,
      image: m.image,
    };
  });
}
export const cartTotal = (d: Pick<Demo, 'cart' | 'generics' | 'shopId'>) => cartLines(d).reduce((sum, l) => sum + l.price * l.qty, 0);
export const cartMrp = (cart: Demo['cart']) => Object.entries(cart).reduce((sum, [id, n]) => sum + medicineOf(id).mrp * n, 0);
export function setQuantity(d: Demo, id: string, qty: number): Demo {
  const cart = { ...d.cart };
  if (qty > 0) {
    cart[id] = Math.min(qty, 10);
  } else {
    delete cart[id];
  }
  return { ...d, cart };
}
export function shareRecords(d: Demo, to: string, photo: PhotoName | undefined, records: string[], until: string): Demo {
  return {
    ...d,
    // Sharing again with the same person replaces the old access.
    shares: [{ id: `s${d.seq}`, to, photo, records, until }, ...d.shares.filter(s => s.to !== to)],
    seq: d.seq + 1,
    activity: [
      {
        title: records.length === 1 ? 'You shared 1 record' : `You shared ${records.length} records`,
        text: `With ${to}`,
        when: clock(),
        icon: 'share',
      },
      ...d.activity,
    ],
  };
}
export function stopShare(d: Demo, id: string): Demo {
  const s = d.shares.find(x => x.id === id);
  return s
    ? {
        ...d,
        shares: d.shares.filter(x => x.id !== id),
        activity: [{ title: 'You stopped access', text: s.to, when: clock(), icon: 'stop' }, ...d.activity],
      }
    : d;
}

export const whenText = (b: Booking, label: (iso: string) => string) =>
  b.kind === 'medicine' && !/\d (am|pm)$/.test(b.time) ? b.time : `${label(b.day)}, ${b.time}`;
export const totalText = (b: Booking) => inr(billTotal(b.bill));

/** One tap for seniors: largest text and strong contrast together, and back again. */
export const seniorMode = (d: Demo): Demo =>
  d.contrast ? { ...d, contrast: false, textScale: 1 } : { ...d, contrast: true, textScale: 1.24 };

// ---------------------------------------------------------------- provider

type Store = {
  demo: Demo;
  set: (change: (d: Demo) => Demo) => void;
  /** Adds a booking and returns it, so a screen can open it at once. */
  book: (b: NewBooking) => Booking;
  /** Health Locker is open. Never saved: it is locked again after a restart. */
  unlocked: boolean;
  setUnlocked: (on: boolean) => void;
};
const Context = createContext<Store | null>(null);
// v2: fees without a patient platform fee, family names in capitals. Older sample data is left behind.
const KEY = 'demo.v2';
const LOCK_AFTER = 60_000;

export function DemoProvider({ children }: { children: React.ReactNode }) {
  const { session, ready } = useSession();
  const initialData = () => (isUserApiConfigured() ? emptyDemo() : seedDemo());
  const [demo, setDemo] = useState<Demo>(initialData);
  const [unlocked, setUnlocked] = useState(false);
  const latest = useRef(demo);
  const loaded = useRef(false);
  const wasIn = useRef(false);

  const set = useCallback((change: (d: Demo) => Demo) => {
    latest.current = change(latest.current);
    setDemo(latest.current);
  }, []);
  const book = useCallback((b: NewBooking) => {
    const [next, booking] = addBooking(latest.current, b);
    latest.current = next;
    setDemo(next);
    return booking;
  }, []);

  useEffect(() => {
    AsyncStorage.getItem(KEY)
      .then(text => {
        if (text) {
          const saved = JSON.parse(text) as Demo;
          if (isUserApiConfigured()) {
            // In server mode, drop old cached demo.v2 sample records; keep only display preferences.
            set(d => ({
              ...d,
              textScale: saved.textScale ?? d.textScale,
              contrast: saved.contrast ?? d.contrast,
              theme: saved.theme ?? d.theme,
              lowData: saved.lowData ?? d.lowData,
            }));
          } else {
            set(d => freshen({ ...d, ...saved }));
          }
        }
      })
      .catch(() => {})
      .finally(() => {
        loaded.current = true;
      });
  }, [set]);
  useEffect(() => {
    if (loaded.current) {
      AsyncStorage.setItem(KEY, JSON.stringify(demo)).catch(() => {});
    }
  }, [demo]);

  // Logging out or deleting the account leaves nothing of this person behind.
  useEffect(() => {
    if (ready && wasIn.current && !session.verified) {
      set(() => (isUserApiConfigured() ? emptyDemo() : seedDemo()));
      setUnlocked(false);
    }
    wasIn.current = session.verified;
  }, [ready, session.verified, set]);

  // Locks again when the app has been away for a minute.
  useEffect(() => {
    let left = 0;
    const listener = AppState.addEventListener('change', state => {
      if (state === 'background') {
        left = Date.now();
      } else if (state === 'active' && left && Date.now() - left > LOCK_AFTER) {
        setUnlocked(false);
      }
    });
    return () => listener.remove();
  }, []);

  const value = useMemo(() => ({ demo, set, book, unlocked, setUnlocked }), [demo, set, book, unlocked]);
  return <Context.Provider value={value}>{children}</Context.Provider>;
}

export function useDemo() {
  const store = useContext(Context);
  if (!store) {
    throw new Error('useDemo must be used inside DemoProvider');
  }
  return store;
}

/** Name, age and need on one line, for trips. */
export const patientLine = (b: Booking) =>
  [b.patientInfo?.name || b.patient, b.patientInfo?.age, b.patientInfo?.gender, b.patientInfo?.need].filter(Boolean).join(', ');

/** SUSHILA PATEL is shown as Sushila in short places. */
export const nick = (name: string) => {
  const word = name.split(' ')[0] ?? '';
  return word.charAt(0) + word.slice(1).toLowerCase();
};

/** People a booking can be for: the account holder and family who joined. */
export function usePeople() {
  const { demo } = useDemo();
  const { session } = useSession();
  return useMemo(
    () => [
      {
        id: 'Myself',
        name: session.profile?.name ?? 'Myself',
        relation: '',
        photo: undefined as PhotoName | undefined,
        uri: session.profile?.photoUri,
      },
      ...(demo.bookForEachOther
        ? demo.members
            .filter(m => m.status === 'active')
            .map(m => ({ id: nick(m.name), name: m.name, relation: m.relation, photo: m.photo, uri: undefined as string | undefined }))
        : []),
    ],
    [demo.bookForEachOther, demo.members, session.profile],
  );
}
