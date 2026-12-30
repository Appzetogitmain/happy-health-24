import ambulanceImg from '../assets/services/ambulance.webp';
import doctorsImg from '../assets/services/doctors.webp';
import homevisitImg from '../assets/services/homevisit.webp';
import labImg from '../assets/services/lab.webp';
import lockerImg from '../assets/services/locker.webp';
import medicinesImg from '../assets/services/medicines.webp';
import shieldImg from '../assets/services/shield.webp';
import videoImg from '../assets/services/video.webp';

import arjunPhoto from '../assets/photos/arjun.webp';
import manPhoto from '../assets/photos/man.webp';
import priyaPhoto from '../assets/photos/priya.webp';
import rameshPhoto from '../assets/photos/ramesh.webp';
import womanPhoto from '../assets/photos/woman.webp';

export type PastelTone = 'lavender' | 'butter' | 'peach' | 'mint' | 'blue' | 'rose';

export const PASTEL_BG: Record<PastelTone, string> = {
  lavender: 'bg-hh-pastel-lavender',
  butter: 'bg-hh-pastel-butter',
  peach: 'bg-hh-pastel-peach',
  mint: 'bg-hh-pastel-mint',
  blue: 'bg-hh-pastel-blue',
  rose: 'bg-hh-pastel-rose',
};

export interface HeroActivityRow {
  id: string;
  title: string;
  subtitle: string;
  meta: string;
  timeNote: string;
  tone: PastelTone;
  icon: string;
}

export type HeroAppRole = 'user' | 'partner' | 'rider';

export const HERO_ROLE_LABELS: Record<HeroAppRole, { label: string; headerTitle: string; headerSub: string }> = {
  user: {
    label: 'Patient app',
    headerTitle: 'Aarav · Vadodara',
    headerSub: 'Family Cluster · 3 members',
  },
  partner: {
    label: 'Partner app',
    headerTitle: 'Care Well Clinic',
    headerSub: 'Dr. Arjun Shah · Open',
  },
  rider: {
    label: 'Rider app',
    headerTitle: 'Rohan Parmar',
    headerSub: 'Online · Karelibaug zone',
  },
};

export const HERO_ROLE_ROWS: Record<HeroAppRole, HeroActivityRow[]> = {
  user: [
    {
      id: 'consult',
      title: 'Doctor Consult',
      subtitle: 'Dr. Meera Shah · Video',
      meta: '5:45 pm today',
      timeNote: 'Today',
      tone: 'lavender',
      icon: doctorsImg,
    },
    {
      id: 'pharmacy',
      title: 'Medicine Bids',
      subtitle: 'Telma 40 · 3 shop quotes',
      meta: 'From ₹215',
      timeNote: '25 min ETA',
      tone: 'butter',
      icon: medicinesImg,
    },
    {
      id: 'lab',
      title: 'Lab Home Test',
      subtitle: 'Complete Health Checkup',
      meta: 'Tomorrow 8:00 am',
      timeNote: 'OTP 4821',
      tone: 'peach',
      icon: labImg,
    },
    {
      id: 'locker',
      title: 'Health Locker',
      subtitle: '12 records · PIN locked',
      meta: 'Synced',
      timeNote: 'Shared 24h',
      tone: 'mint',
      icon: lockerImg,
    },
  ],
  partner: [
    {
      id: 'p1',
      title: 'Video Request',
      subtitle: 'Sanjay Desai · Chest check',
      meta: '₹500',
      timeNote: 'Now',
      tone: 'lavender',
      icon: videoImg,
    },
    {
      id: 'p2',
      title: 'Clinic Check-in',
      subtitle: 'Ramesh Patel · Follow-up',
      meta: 'OTP 7310',
      timeNote: '11:00 am',
      tone: 'butter',
      icon: doctorsImg,
    },
    {
      id: 'p3',
      title: 'Pharmacy Quote',
      subtitle: 'Rx #HH-204 · 4 items',
      meta: 'Bid ₹385',
      timeNote: '4 min ago',
      tone: 'peach',
      icon: medicinesImg,
    },
    {
      id: 'p4',
      title: 'Wallet Settlement',
      subtitle: 'T+2 payout verified',
      meta: '₹2,026',
      timeNote: 'Ready',
      tone: 'mint',
      icon: shieldImg,
    },
  ],
  rider: [
    {
      id: 'r1',
      title: 'Medicine Pickup',
      subtitle: 'Care Chemists -> Alkapuri',
      meta: 'OTP 3914',
      timeNote: '1.2 km',
      tone: 'butter',
      icon: medicinesImg,
    },
    {
      id: 'r2',
      title: 'Blood Sample',
      subtitle: 'Cold box · Maa · Karelibaug',
      meta: '3 tubes',
      timeNote: '9:00 am',
      tone: 'peach',
      icon: labImg,
    },
    {
      id: 'r3',
      title: 'Home Visit Escort',
      subtitle: 'Dr. Rohan · VIP Road',
      meta: 'Verified',
      timeNote: '2:30 pm',
      tone: 'lavender',
      icon: homevisitImg,
    },
    {
      id: 'r4',
      title: 'Ambulance Dispatch',
      subtitle: 'ALS Unit · Separate from 108',
      meta: 'Standby',
      timeNote: '0.8 km',
      tone: 'rose',
      icon: ambulanceImg,
    },
  ],
};

export const HERO_QUICK_SERVICES = [
  { key: 'doctors', label: 'Doctors', icon: doctorsImg, tone: 'blue' as PastelTone },
  { key: 'medicines', label: 'Pharmacy', icon: medicinesImg, tone: 'peach' as PastelTone },
  { key: 'lab', label: 'Labs', icon: labImg, tone: 'lavender' as PastelTone },
  { key: 'ambulance', label: 'Ambulance', icon: ambulanceImg, tone: 'rose' as PastelTone },
];

export const FAMILY_MEMBERS = [
  { name: 'Aarav', photo: manPhoto, role: 'You' },
  { name: 'Maa', photo: womanPhoto, role: 'Parent' },
  { name: 'Papa', photo: rameshPhoto, role: 'Parent' },
];

export const FAMILY_TODAY_FEED = [
  {
    id: 'f1',
    time: '8:30 am',
    title: 'Sample Collected',
    detail: 'Home phlebotomist · OTP 4821',
    member: 'Maa',
    avatar: womanPhoto,
    tone: 'peach' as PastelTone,
  },
  {
    id: 'f2',
    time: '11:15 am',
    title: '3 Pharmacy Quotes',
    detail: 'Telma 40 refill · from ₹215',
    member: 'Papa',
    avatar: rameshPhoto,
    tone: 'butter' as PastelTone,
  },
  {
    id: 'f3',
    time: '2:00 pm',
    title: 'Video Consultation',
    detail: 'Dr. Meera Shah · Cardiologist',
    member: 'Maa',
    avatar: womanPhoto,
    tone: 'lavender' as PastelTone,
  },
  {
    id: 'f4',
    time: '5:40 pm',
    title: 'Report Added',
    detail: 'CBC & HbA1c saved to Locker',
    member: 'Aarav',
    avatar: manPhoto,
    tone: 'mint' as PastelTone,
  },
];

export const CARE_SUMMARY_TILES = [
  { label: 'Consults', value: '3 visits', note: 'Video & clinic', tone: 'lavender' as PastelTone },
  { label: 'Medicines', value: '2 active', note: 'Refill in 3 days', tone: 'peach' as PastelTone },
  { label: 'Lab Trends', value: 'HbA1c 5.8%', note: 'Down 0.4 vs Oct', tone: 'butter' as PastelTone },
  { label: 'Vaccines', value: 'Up to date', note: 'Child & senior log', tone: 'mint' as PastelTone },
];

// 7 columns (Mon..Sun) x 8 time blocks: 0=empty, 1=aqua/soft, 2=primary, 3=amber highlight
export const CARE_PATTERN_MATRIX: number[][] = [
  [2, 0, 2, 1, 2, 0, 1],
  [1, 2, 0, 2, 1, 2, 0],
  [2, 2, 1, 0, 2, 1, 2],
  [0, 1, 3, 2, 0, 2, 1],
  [2, 0, 1, 2, 3, 0, 2],
  [1, 2, 2, 0, 1, 2, 0],
  [3, 1, 0, 1, 2, 1, 2],
];

export interface QuickActionTab {
  id: 'doctor' | 'medicine' | 'lab' | 'ambulance' | 'sos';
  label: string;
  stepTitle: string;
  stepBadge: string;
  headline: string;
  detail: string;
  cta: string;
  icon: string;
  doctorPhoto?: string;
  tone: PastelTone;
  otpNote: string;
}

export const QUICK_CARE_ACTIONS: QuickActionTab[] = [
  {
    id: 'doctor',
    label: 'Doctor',
    stepTitle: 'Tap Doctor',
    stepBadge: '1 · Instant Consult',
    headline: 'Dr. Meera Shah',
    detail: 'Cardiologist · Video or Clinic · Next slot 5:45 pm',
    cta: 'Book video consult · ₹600',
    icon: doctorsImg,
    doctorPhoto: priyaPhoto,
    tone: 'lavender',
    otpNote: 'Clinic check-in confirmed with 4-digit OTP',
  },
  {
    id: 'medicine',
    label: 'Pharmacy',
    stepTitle: 'Tap Pharmacy',
    stepBadge: '2 · Local Quotes',
    headline: 'Upload Prescription',
    detail: 'Nearby licensed shops send bids & generic options',
    cta: 'Request pharmacy quotes',
    icon: medicinesImg,
    tone: 'butter',
    otpNote: 'Rider hands over order only after 4-digit OTP',
  },
  {
    id: 'lab',
    label: 'Lab Test',
    stepTitle: 'Tap Lab Test',
    stepBadge: '3 · Home Collection',
    headline: 'Complete Checkup',
    detail: '64 parameters · Home sample tomorrow 8:00 am',
    cta: 'Schedule pickup · ₹1,499',
    icon: labImg,
    tone: 'peach',
    otpNote: 'Barcode checklist & cold-box verification',
  },
  {
    id: 'ambulance',
    label: 'Ambulance',
    stepTitle: 'Tap Ambulance',
    stepBadge: '4 · Trip Dispatch',
    headline: 'Private Ambulance',
    detail: 'Separate from govt 108/112 · Basic or ICU vehicle',
    cta: 'Check fare & nearby drivers',
    icon: ambulanceImg,
    tone: 'rose',
    otpNote: 'Boarding and drop confirmed via trip OTP codes',
  },
  {
    id: 'sos',
    label: 'Family SOS',
    stepTitle: 'Tap SOS',
    stepBadge: '5 · Emergency Siren',
    headline: 'Double-tap Alert',
    detail: '3-second countdown rings family phones with live pin',
    cta: 'Test SOS flow safely',
    icon: shieldImg,
    doctorPhoto: arjunPhoto,
    tone: 'rose',
    otpNote: 'Direct 108 / 112 dialer always one tap away',
  },
];

export const PHARMACY_BIDS_GRID = [
  { name: 'Care Chemists', price: '₹385', sub: '25 min · Verified', tone: 'blue' as PastelTone, badge: 'Best' },
  { name: 'MedPoint', price: '₹415', sub: '30 min · 0.9 km', tone: 'butter' as PastelTone },
  { name: 'Generic Alt', price: '₹215', sub: 'Same salt · 44% less', tone: 'mint' as PastelTone },
  { name: 'OTP Check', price: '4-digit', sub: 'At doorstep delivery', tone: 'lavender' as PastelTone },
];

export const TRUST_PILLARS = [
  {
    title: '22 Indian languages',
    description:
      'Switch between English, Hindi, Gujarati, Marathi, Tamil, and every scheduled language with adjustable text size.',
    icon: homevisitImg,
    tone: 'blue' as PastelTone,
  },
  {
    title: 'Two-way 4-digit OTP safety',
    description:
      'Every medicine delivery, sample pickup, home visit, and ambulance trip is verified with an in-app handover code.',
    icon: shieldImg,
    tone: 'mint' as PastelTone,
  },
  {
    title: 'PIN-locked Health Locker',
    description:
      'Keep prescriptions, lab reports, and child immunization schedules organized, and share time-limited links with doctors.',
    icon: lockerImg,
    tone: 'butter' as PastelTone,
  },
  {
    title: 'Native iOS & Android apps',
    description:
      'Dedicated mobile apps for patients, doctors & clinics, and doorstep riders across India.',
    icon: videoImg,
    tone: 'peach' as PastelTone,
  },
];

export const FOUNDER_NOTE_PARAGRAPHS = [
  'We built Happy Health 24 for the moments when looking after your parents or children shouldn’t mean juggling five different apps.',
  'Whether you are comparing honest quotes from nearby pharmacies, booking a video consult with a trusted doctor, or arranging a home blood draw for family back in India, everything belongs in one calm place.',
  'Every doorstep delivery, home visit, and ambulance trip is verified with a two-way 4-digit OTP—and your Health Locker stays under your own PIN, ready in English and 22 Indian languages.',
  'Thank you for trusting us with your family’s everyday care.',
];
