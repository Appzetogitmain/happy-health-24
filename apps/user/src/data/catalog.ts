import type { PhotoName, ServiceImageName } from '@shared/images';
import { minutes } from '../utils/format';
import { specialities } from './specialities';

export * from './specialities';
export { labSections, testOf, tests, type LabTest } from './labtests';

/**
 * Sample catalogue for the demo build. Every name, price and rating is made up.
 * The backend replaces this file; the screens keep the same shapes.
 */

// ---------------------------------------------------------------- doctors

export type Mode = 'clinic' | 'home' | 'video' | 'audio' | 'chat';
export const modes: { id: Mode; title: string }[] = [
  { id: 'clinic', title: 'Clinic' },
  { id: 'home', title: 'Home' },
  { id: 'video', title: 'Video' },
  { id: 'audio', title: 'Audio' },
  { id: 'chat', title: 'Chat' },
];

export type Doctor = {
  id: string;
  name: string;
  photo?: PhotoName;
  speciality: string;
  degree: string;
  years: number;
  rating: string;
  reviews: number;
  patients: string;
  place: string;
  km: number;
  female?: boolean;
  fees: Partial<Record<Mode, number>>;
  /** Council registration number. Samples are all zeros at the start, so none belongs to a real doctor. */
  reg: string;
  phone: string;
  address: string;
};
type Known = Omit<Doctor, 'reg' | 'phone' | 'address'>;
const fees = (clinic: number, home: number, video: number, audio: number, chat: number) => ({ clinic, home, video, audio, chat });
const known: Known[] = [
  {
    id: 'meera',
    name: 'DR. MEERA SHAH',
    photo: 'priya',
    speciality: 'heart',
    degree: 'MBBS, MD, DM',
    years: 14,
    rating: '4.8',
    reviews: 212,
    patients: '3,400+',
    place: 'HEARTCARE CLINIC',
    km: 2.1,
    female: true,
    fees: fees(700, 1500, 600, 500, 400),
  },
  {
    id: 'kabir',
    name: 'DR. KABIR SETHI',
    photo: 'imran',
    speciality: 'heart',
    degree: 'MBBS, DM',
    years: 9,
    rating: '4.7',
    reviews: 148,
    patients: '1,900+',
    place: 'CITY HOSPITAL',
    km: 2.6,
    fees: { clinic: 800, video: 650, audio: 550 },
  },
  {
    id: 'nisha',
    name: 'DR. NISHA PATEL',
    photo: 'kavya',
    speciality: 'heart',
    degree: 'MBBS, MD',
    years: 11,
    rating: '4.6',
    reviews: 96,
    patients: '1,200+',
    place: 'PATEL HEART CLINIC',
    km: 3.4,
    female: true,
    fees: fees(600, 1400, 500, 400, 300),
  },
  {
    id: 'rohan',
    name: 'DR. ROHAN MEHTA',
    photo: 'rohan',
    speciality: 'general',
    degree: 'MBBS, MD',
    years: 18,
    rating: '4.9',
    reviews: 331,
    patients: '5,200+',
    place: 'MEHTA CLINIC',
    km: 4.0,
    fees: fees(500, 900, 400, 350, 250),
  },
  {
    id: 'arjun',
    name: 'DR. ARJUN NAIR',
    photo: 'arjun',
    speciality: 'dental',
    degree: 'BDS, MDS',
    years: 8,
    rating: '4.7',
    reviews: 174,
    patients: '2,100+',
    place: 'SMILE DENTAL CARE',
    km: 1.9,
    fees: { clinic: 400, video: 300 },
  },
  {
    id: 'farida',
    name: 'DR. FARIDA KHAN',
    speciality: 'general',
    degree: 'MBBS, DNB',
    years: 12,
    rating: '4.6',
    reviews: 205,
    patients: '2,800+',
    place: 'KARELIBAUG HEALTH POINT',
    km: 0.9,
    female: true,
    fees: fees(400, 850, 350, 300, 200),
  },
  {
    id: 'jignesh',
    name: 'DR. JIGNESH SOLANKI',
    speciality: 'child',
    degree: 'MBBS, MD Pediatrics',
    years: 16,
    rating: '4.8',
    reviews: 289,
    patients: '4,100+',
    place: 'LITTLE STEPS CLINIC',
    km: 1.7,
    fees: fees(500, 1100, 450, 350, 300),
  },
  {
    id: 'hetal',
    name: 'DR. HETAL DESAI',
    speciality: 'skin',
    degree: 'MBBS, DDVL',
    years: 10,
    rating: '4.5',
    reviews: 121,
    patients: '1,600+',
    place: 'DESAI SKIN CLINIC',
    km: 2.8,
    female: true,
    fees: { clinic: 600, video: 500, chat: 300 },
  },
  {
    id: 'vikram',
    name: 'DR. VIKRAM RANA',
    speciality: 'bones',
    degree: 'MBBS, MS Ortho',
    years: 20,
    rating: '4.7',
    reviews: 198,
    patients: '3,900+',
    place: 'RANA ORTHO CENTRE',
    km: 3.1,
    fees: fees(700, 1600, 550, 450, 350),
  },
  {
    id: 'leena',
    name: 'DR. LEENA JOSEPH',
    speciality: 'eyes',
    degree: 'MBBS, MS',
    years: 13,
    rating: '4.6',
    reviews: 110,
    patients: '1,800+',
    place: 'CLEAR VISION CLINIC',
    km: 2.2,
    female: true,
    fees: { clinic: 500, video: 400 },
  },
  {
    id: 'anand',
    name: 'DR. ANAND KULKARNI',
    speciality: 'brain',
    degree: 'MBBS, DM Neurology',
    years: 17,
    rating: '4.8',
    reviews: 87,
    patients: '1,400+',
    place: 'CITY HOSPITAL',
    km: 2.6,
    fees: { clinic: 1000, video: 850, audio: 700 },
  },
  {
    id: 'sunil',
    name: 'DR. SUNIL TRIVEDI',
    speciality: 'chest',
    degree: 'MBBS, MD',
    years: 15,
    rating: '4.5',
    reviews: 92,
    patients: '1,300+',
    place: 'BREATHE WELL CLINIC',
    km: 3.8,
    fees: fees(600, 1300, 500, 400, 300),
  },
  {
    id: 'kiran',
    name: 'DR. KIRAN BHATT',
    speciality: 'diabetes',
    degree: 'MBBS, MD',
    years: 12,
    rating: '4.7',
    reviews: 163,
    patients: '2,600+',
    place: 'SUGAR CARE CLINIC',
    km: 1.5,
    female: true,
    fees: fees(550, 1200, 450, 400, 300),
  },
  {
    id: 'paresh',
    name: 'DR. PARESH MODI',
    speciality: 'stomach',
    degree: 'MBBS, DM',
    years: 14,
    rating: '4.6',
    reviews: 101,
    patients: '1,500+',
    place: 'MODI GASTRO CLINIC',
    km: 3.3,
    fees: { clinic: 800, video: 650, audio: 550 },
  },
  {
    id: 'savita',
    name: 'DR. SAVITA PANDYA',
    speciality: 'ayurveda',
    degree: 'BAMS, MD Ayurveda',
    years: 19,
    rating: '4.7',
    reviews: 140,
    patients: '2,200+',
    place: 'SANJIVANI AYURVEDA',
    km: 2.0,
    female: true,
    fees: fees(400, 900, 350, 300, 200),
  },
  {
    id: 'deepak',
    name: 'DR. DEEPAK RAO',
    speciality: 'homeopathy',
    degree: 'BHMS, MD',
    years: 11,
    rating: '4.4',
    reviews: 78,
    patients: '1,100+',
    place: 'RAO HOMEOPATHY',
    km: 2.4,
    fees: { clinic: 300, video: 250, audio: 250, chat: 200 },
  },
  {
    id: 'tanvi',
    name: 'DR. TANVI GANDHI',
    speciality: 'braces',
    degree: 'BDS, MDS Ortho',
    years: 7,
    rating: '4.8',
    reviews: 66,
    patients: '800+',
    place: 'SMILE DENTAL CARE',
    km: 1.9,
    female: true,
    fees: { clinic: 600, video: 400 },
  },
  {
    id: 'nilesh',
    name: 'DR. NILESH PARIKH',
    speciality: 'physio',
    degree: 'BPT, MPT',
    years: 9,
    rating: '4.8',
    reviews: 155,
    patients: '1,700+',
    place: 'MOVE WELL PHYSIO',
    km: 1.2,
    fees: { clinic: 450, home: 800, video: 350 },
  },
  {
    id: 'ritu',
    name: 'DR. RITU CHAUHAN',
    speciality: 'sports',
    degree: 'BPT, MPT Sports',
    years: 6,
    rating: '4.6',
    reviews: 52,
    patients: '600+',
    place: 'MOVE WELL PHYSIO',
    km: 1.2,
    female: true,
    fees: { clinic: 500, home: 900 },
  },
];
const first = [
  'ASHA',
  'NIRAV',
  'POOJA',
  'SAMIR',
  'REKHA',
  'HARDIK',
  'ZOYA',
  'MANISH',
  'KOMAL',
  'TEJAS',
  'ANITA',
  'YASH',
  'SHABNAM',
  'DHRUV',
  'LATA',
  'CHIRAG',
  'NEHA',
  'RAKESH',
  'FATIMA',
  'JAY',
];
const last = ['VYAS', 'AMIN', 'PATHAK', 'CHOKSI', 'DAVE', 'MISTRY', 'SAIYED'];
/** Fills every speciality that has no hand-written sample, so no list is empty. */
const filled: Known[] = specialities
  .filter(x => !known.some(d => d.speciality === x.id))
  .map((x, i) => {
    const clinic = 400 + (i % 8) * 100;
    return {
      id: `s-${x.id}`,
      name: `DR. ${first[i % first.length]} ${last[i % last.length]}`,
      speciality: x.id,
      degree: { Allopathy: 'MBBS, MD', AYUSH: 'MD AYUSH', Dental: 'BDS, MDS', Physio: 'BPT, MPT' }[x.pillar],
      years: 5 + ((i * 3) % 20),
      rating: (4.2 + (i % 8) / 10).toFixed(1),
      reviews: 24 + ((i * 17) % 190),
      patients: `${600 + ((i * 130) % 2400)}+`,
      place: ['CITY HOSPITAL', 'KARELIBAUG HEALTH POINT', 'SUNRISE HOSPITAL', 'VIP ROAD CLINIC'][i % 4]!,
      km: Number((0.8 + ((i * 7) % 40) / 10).toFixed(1)),
      female: i % 2 === 0,
      fees: { clinic, home: clinic * 2, video: clinic - 100, audio: clinic - 150, chat: clinic - 200 },
    };
  });
export const doctors: Doctor[] = [...known, ...filled].map((d, i) => ({
  ...d,
  reg: `${specialities.find(x => x.id === d.speciality)!.pillar === 'Allopathy' ? 'G' : 'GJ'}-00${String(i + 1).padStart(3, '0')}`,
  phone: `+91 00000 00${String(i + 101)}`,
  address: `${d.place}, VIP ROAD, KARELIBAUG, VADODARA 390018`,
}));
export const doctorOf = (id: string) => doctors.find(d => d.id === id)!;

const clinicTimes = [
  '10:00 am',
  '10:15 am',
  '11:00 am',
  '11:45 am',
  '3:30 pm',
  '3:45 pm',
  '4:15 pm',
  '4:45 pm',
  '5:30 pm',
  '5:45 pm',
  '6:15 pm',
  '6:30 pm',
];
const homeWindows = ['9:00 to 11:00 am', '12:00 to 2:00 pm', '4:00 to 6:00 pm', '6:00 to 8:00 pm'];
/** Free times on a day. Today hides times that start within half an hour. */
export function freeTimes(mode: Mode, dayOffset: number, now = new Date()): string[] {
  const all = mode === 'home' ? homeWindows : clinicTimes;
  const from = dayOffset === 0 ? now.getHours() * 60 + now.getMinutes() + 30 : 0;
  return all.filter(t => minutes(t) >= from);
}
export const bands = [
  { title: 'Morning', from: 0, to: 12 * 60 },
  { title: 'Afternoon', from: 12 * 60, to: 17 * 60 },
  { title: 'Evening', from: 17 * 60, to: 24 * 60 },
];

// ---------------------------------------------------------------- medicines

export type Medicine = {
  id: string;
  name: string;
  salt: string;
  pack: string;
  price: number;
  mrp: number;
  photo: PhotoName;
  /** For items that are not tablets. */
  image?: ServiceImageName;
  need: string;
  /** Needs a prescription. */
  rx?: boolean;
  generic?: { name: string; price: number };
};
export const medicines: Medicine[] = [
  {
    id: 'telma',
    name: 'TELMA 40 MG',
    salt: 'Telmisartan',
    pack: '30 tablets',
    price: 186,
    mrp: 227,
    photo: 'med1',
    need: 'heart',
    rx: true,
  },
  {
    id: 'glycomet',
    name: 'GLYCOMET 500 MG',
    salt: 'Metformin',
    pack: '60 tablets',
    price: 142,
    mrp: 165,
    photo: 'med3',
    need: 'diabetes',
    rx: true,
    generic: { name: 'METFORMIN 500 MG', price: 98 },
  },
  {
    id: 'atorva',
    name: 'ATORVA 10 MG',
    salt: 'Atorvastatin',
    pack: '30 tablets',
    price: 204,
    mrp: 240,
    photo: 'med2',
    need: 'heart',
    rx: true,
    generic: { name: 'ATORVASTATIN 10 MG', price: 190 },
  },
  {
    id: 'vitd',
    name: 'VITAMIN D3 60K',
    salt: 'Cholecalciferol',
    pack: '4 capsules',
    price: 80,
    mrp: 114,
    photo: 'med3',
    need: 'pain',
    rx: true,
  },
];
export const medicineOf = (id: string) => medicines.find(m => m.id === id)!;
/** What the pharmacist reads on the sample prescription. */
export const prescribed = ['telma', 'glycomet', 'atorva', 'vitd'];

export type Shop = {
  id: string;
  name: string;
  rating: string;
  ratings: number;
  km: number;
  open: string;
  allDay?: boolean;
  minutes: number | null;
  pharmacist: string;
  address: string;
  factor: number;
  stock: number;
  licence: string;
  phone: string;
  warehouse?: boolean;
};
const local: Omit<Shop, 'licence' | 'phone'>[] = [
  {
    id: 'shree',
    name: 'SHREE MEDICAL STORE',
    rating: '4.7',
    ratings: 486,
    km: 0.8,
    open: 'Open until 11:00 pm',
    minutes: 45,
    pharmacist: 'KETAN SHAH',
    address: '8 MARKET ROAD, KARELIBAUG',
    factor: 1,
    stock: 4,
  },
  {
    id: 'arogya',
    name: 'AROGYA CHEMIST',
    rating: '4.5',
    ratings: 302,
    km: 1.4,
    open: 'Open 24 hours',
    allDay: true,
    minutes: 30,
    pharmacist: 'BHAVNA PATEL',
    address: '21 STATION ROAD, KARELIBAUG',
    factor: 1.06,
    stock: 4,
  },
  {
    id: 'citycare',
    name: 'CITY CARE PHARMACY',
    rating: '4.6',
    ratings: 251,
    km: 2.2,
    open: 'Open until 10:00 pm',
    minutes: 60,
    pharmacist: 'IMTIAZ SHEIKH',
    address: '3 GARDEN PLAZA, FATEHGUNJ',
    factor: 1.12,
    stock: 3,
  },
  {
    id: 'patel',
    name: 'PATEL MEDICALS',
    rating: '4.4',
    ratings: 174,
    km: 2.9,
    open: 'Open until 9:30 pm',
    minutes: null,
    pharmacist: 'HARSH PATEL',
    address: '14 TOWER CHOWK, KARELIBAUG',
    factor: 1.04,
    stock: 4,
  },
];
const papers = (i: number) => ({ licence: `GJ-VAD-0000${i + 1} (20B), GJ-VAD-0001${i + 1} (21B)`, phone: `+91 00000 0020${i + 1}` });
/** Nearest first, as the SOW asks. */
export const shops: Shop[] = local.map((x, i) => ({ ...x, ...papers(i) }));
/** Mode B of the SOW: cheaper, for monthly medicines, in one to two days. */
export const warehouse: Shop = {
  id: 'warehouse',
  name: 'TIE-UP CENTRAL WAREHOUSE',
  rating: '4.6',
  ratings: 918,
  km: 18,
  open: 'Delivers in 1 to 2 days',
  minutes: 2880,
  pharmacist: 'MAYANK JOSHI',
  address: 'GIDC ESTATE, MAKARPURA, VADODARA',
  factor: 0.85,
  stock: 4,
  warehouse: true,
  ...papers(8),
};
export const shopOf = (id: string) => [...shops, warehouse].find(s => s.id === id)!;

// ---------------------------------------------------------------- lab

export type Lab = { id: string; name: string; rating: string; km: number; text: string; factor: number };
export const labs: Lab[] = [
  { id: 'citypath', name: 'CITY PATH LAB', rating: '4.7', km: 1.6, text: 'Reports signed by a pathologist', factor: 1 },
  { id: 'lifelink', name: 'LIFELINK DIAGNOSTICS', rating: '4.5', km: 2.8, text: 'Reports 6 hours sooner', factor: 1.1 },
];
export const labOf = (id: string) => labs.find(l => l.id === id)!;
export const labTimes = ['6:00 to 7:00 am', '7:00 to 8:00 am', '8:00 to 9:00 am', '9:00 to 10:00 am'];

// ---------------------------------------------------------------- ambulance

export type Vehicle = {
  id: string;
  name: string;
  text: string;
  minutes: number;
  base: number;
  perKm: number;
  photo?: PhotoName;
  image: ServiceImageName;
  inside: string;
  /** Shavvahini: for someone who has died. */
  hearse?: boolean;
};
export const vehicles: Vehicle[] = [
  {
    id: 'ac',
    name: 'AC with oxygen',
    text: 'Stretcher, oxygen, attendant',
    minutes: 6,
    base: 800,
    perKm: 40,
    photo: 'amb',
    image: 'ambulance',
    inside: 'Air-conditioned cabin, stretcher, oxygen cylinder with flowmeter, basic life support',
  },
  {
    id: 'regular',
    name: 'Regular',
    text: 'Non-AC, stretcher, first aid',
    minutes: 9,
    base: 500,
    perKm: 30,
    image: 'ambulance',
    inside: 'Stretcher, first-aid kit, oxygen cylinder support',
  },
  {
    id: 'icu',
    name: 'ICU',
    text: 'Ventilator, monitor, paramedic',
    minutes: 14,
    base: 3000,
    perKm: 100,
    image: 'monitor',
    inside: 'Ventilator, cardiac monitor, defibrillator, infusion pumps, oxygen, paramedic',
  },
  {
    id: 'hearse',
    name: 'Shavvahini',
    text: 'Hearse van with stretcher',
    minutes: 20,
    base: 1200,
    perKm: 25,
    image: 'homevisit',
    inside: 'Clean covered cabin, stretcher, seats for family',
    hearse: true,
  },
  {
    id: 'freezer',
    name: 'Shavvahini with freezer box',
    text: 'Kept at 0 to -5°C',
    minutes: 35,
    base: 3500,
    perKm: 35,
    image: 'homevisit',
    inside: 'Freezer box at 0 to -5°C, stretcher, seats for family',
    hearse: true,
  },
];
export const vehicleOf = (id: string) => vehicles.find(v => v.id === id)!;
export const hospitals = [
  { name: 'CITY HOSPITAL, MAIN ROAD', km: 5.4 },
  { name: 'SUNRISE HOSPITAL, ALKAPURI', km: 7.2 },
  { name: 'GOVERNMENT HOSPITAL, RAOPURA', km: 4.1 },
];
export const addOns = [
  { id: 'oxygen', title: 'Extra oxygen', price: 200 },
  { id: 'attendant', title: 'Nurse on board', price: 500 },
];
export const OPERATOR = {
  name: 'SEVA AMBULANCE',
  owner: 'DINESH PARMAR',
  phone: '+91 00000 00301',
  driver: 'RAMESH PARMAR',
  driverPhone: '+91 00000 00302',
  plate: 'GJ-06-AB-1234',
};
export const fare = (v: Vehicle, km: number) => Math.round(v.base + v.perKm * km);
