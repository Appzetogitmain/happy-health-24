import type { ServiceImageName } from '@shared/images';
import type { DocSpec } from '@core/rules';
import type { Booking, Work } from '../engines/flow';

/** All 17 Partner SOW service categories (Modules 3–19 in docs/SCREEN-MAP.md & PROJECT-CONTEXT.md). */
export type CategoryId =
  | 'doctor'
  | 'pharmacy'
  | 'wholesale_pharmacy'
  | 'laboratory'
  | 'radiology'
  | 'blood_bank'
  | 'ivf'
  | 'oxygen'
  | 'nursing'
  | 'rehab'
  | 'hospital'
  | 'mediclaim'
  | 'equipment'
  | 'ambulance'
  | 'hearse'
  | 'therapies'
  | 'other';

export type EngineKind =
  | 'Appointment'
  | 'Order and delivery'
  | 'Trip dispatch'
  | 'Request and quote'
  | 'Rental, deposit and refill'
  | 'Shift and package'
  | 'Directory';

export type ServiceFieldDef = {
  key: string;
  label: string;
  placeholder?: string;
  kind?: 'text' | 'number' | 'multiline';
  required?: boolean;
};

export type VerificationSpec = {
  /** Exact issuing council, registry, or government authority for this service. */
  authority: string;
  /** Distinct verification inputs required to approve this exact service. */
  fields: ServiceFieldDef[];
  /** Concise checks performed before this service goes live. */
  checks: string[];
};

export type ServiceDetailData = {
  fields: Record<string, string>;
  verification?: Record<string, string>;
  modes: string[];
  completed?: boolean;
  savedAt?: string;
};

export type Service = {
  id: string;
  title: string;
  price: number;
  on: boolean;
  salt?: string;
  strength?: string;
  pack?: string;
  mrp?: number;
  discountPct?: number;
  rxRequired?: boolean;
  sampleType?: string;
  fasting?: boolean;
  reportTime?: string;
  homeCollection?: boolean;
  homeCharge?: number;
  isPackage?: boolean;
  testsIncluded?: string[];
  followUpDays?: number;
  slotMinutes?: number;
  waitingPerHour?: number;
};

export type BuiltInStaffRole = 'Delivery rider' | 'Phlebotomist' | 'Driver' | 'Paramedic' | 'Desk staff';
export type StaffRole = BuiltInStaffRole | (string & {});
export type Person = {
  id: string;
  name: string;
  role?: StaffRole;
  phone?: string;
  emergencyContact?: string;
  status?: 'available' | 'on_task' | 'off_duty';
  codHeld?: number;
  codLimit?: number;
  tasksDone?: number;
  onTimePct?: number;
  rating?: number;
  vehicleReg?: string;
  invited?: boolean;
  /** Partner-issued Rider app login ID (e.g. HH-IMRAN42). */
  loginId?: string;
  /** Partner-set initial/temporary password (UI/UX demo only — hash on server later). */
  loginPassword?: string;
  /** Whether the staff member is allowed to sign in to the Rider app right now. */
  loginActive?: boolean;
  /** True once the partner shared the current ID & password with the staff member. */
  credentialsShared?: boolean;
  /** Required Driving Licence metadata & uploaded photo URI. */
  dlNumber?: string;
  dlExpiry?: string;
  dlUri?: string;
  /** Required Aadhaar Card metadata & uploaded photo URI. */
  aadhaarNumber?: string;
  aadhaarUri?: string;
  docs?: { dl?: boolean; aadhaar?: boolean; rc?: boolean; insurance?: boolean; police?: boolean };
};

export type Branch = {
  id: string;
  name: string;
  city: string;
  address: string;
  pincode: string;
  active: boolean;
};

export type Vehicle = {
  id: string;
  reg: string;
  type: 'Regular' | 'AC' | 'ICU';
  status: 'available' | 'on_trip' | 'off_duty' | 'blocked';
  driverName: string;
  paramedic?: string;
  base: number;
  perKm: number;
  waitingPerHour: number;
  rcValid: boolean;
  insuranceValid: boolean;
  permitValid: boolean;
  fitnessValid: boolean;
  pucValid: boolean;
  photosInside: boolean;
  photosOutside: boolean;
  vahanVerified: boolean;
};

export type LabSlot = {
  id: string;
  area: string;
  window: string;
  booked: number;
  max: number;
  on: boolean;
};

export type ScheduleDay = {
  day: string;
  open: boolean;
  slots: { time: string; blocked: boolean }[];
};

export type PayoutBatch = {
  id: string;
  date: string;
  amount: number;
  utr: string;
  status: 'paid' | 'processing' | 'on_hold';
  orders: number;
};

export type ReviewItem = {
  id: string;
  patient: string;
  bookingId: string;
  rating: number;
  comment: string;
  date: string;
  reply?: string;
  serviceLabel?: string;
  replyAt?: string;
  reportedReason?: string;
  reportedAt?: string;
};

export type DisputeAttachment = {
  uri: string;
  label?: string;
};

export type DisputeItem = {
  id: string;
  bookingId: string;
  title: string;
  amount: number;
  reason: string;
  status: 'open' | 'under_review' | 'resolved';
  partnerReply?: string;
  partnerReplyAt?: string;
  attachmentUri?: string;
  attachments?: DisputeAttachment[];
  raisedAt?: string;
  dueBy?: string;
  checklist?: string[];
  resolutionNote?: string;
  demoPreview?: boolean;
};

export type SupportTicket = {
  id: string;
  subject: string;
  message: string;
  date: string;
  status: 'open' | 'resolved';
};

export type PromoAd = {
  id: string;
  placement: 'carousel' | 'offer_strip' | 'category' | 'sponsored';
  position: number;
  district: string;
  week: string;
  shareMode: 'shared' | 'whole';
  headline: string;
  detail: string;
  offerLabel: string;
  cta: 'Book now' | 'Order now' | 'View offer';
  target: string;
  image: ServiceImageName;
  /** Optional custom banner background color chosen by the partner in the Ad Studio. */
  accentHex?: string;
  /** Optional uploaded banner photo URI (replaces 3D illustration when set). */
  photoUri?: string;
  price: number;
  status: 'approved' | 'pending' | 'rejected' | 'paused';
  reason?: string;
  views: number;
  taps: number;
  bookings: number;
};

export type DeliverySettings = {
  radiusKm: number;
  fee: number;
  freeAbove: number;
  selfPickup: boolean;
  open24x7: boolean;
  hours: string;
};

export type Category = {
  id: CategoryId;
  sowModule: string;
  title: string;
  shortTitle: string;
  blurb: string;
  image: ServiceImageName;
  release: 1 | 2;
  engine: EngineKind;
  docs: DocSpec[];
  autoCheckNote: string;
  servicesTitle: string;
  services: Service[];
  staffTitle: string;
  staff: Person[];
  bookings: Booking[];
  setupFields: ServiceFieldDef[];
  verification: VerificationSpec;
  modeOptions: string[];
  complianceNote?: string;
};

const identity: DocSpec[] = [{ id: 'pan', title: 'PAN card' }];
const licence = (id: string, title: string): DocSpec => ({ id, title, expires: true });
const service = (title: string, price: number, extra?: Partial<Service>): Service => ({
  id: title,
  title,
  price,
  on: true,
  ...extra,
});
const job = (
  id: string,
  work: Work,
  title: string,
  detail: string,
  when: string,
  amount: number,
  code: string,
  more?: Partial<Booking>,
): Booking => ({
  id,
  work,
  title,
  detail,
  when,
  amount,
  code,
  status: 'new',
  step: 0,
  entries: {},
  beneficiary: 'Self',
  paymentMode: 'Online',
  ...more,
});

export const defaultSchedule: ScheduleDay[] = [
  {
    day: 'Today',
    open: true,
    slots: [
      { time: '10:00 am', blocked: false },
      { time: '10:30 am', blocked: false },
      { time: '11:00 am', blocked: false },
      { time: '12:30 pm', blocked: false },
      { time: '4:00 pm', blocked: false },
      { time: '5:30 pm', blocked: true },
    ],
  },
  {
    day: 'Tomorrow',
    open: true,
    slots: [
      { time: '9:30 am', blocked: false },
      { time: '10:00 am', blocked: false },
      { time: '11:30 am', blocked: false },
      { time: '2:00 pm', blocked: false },
      { time: '4:00 pm', blocked: false },
      { time: '6:00 pm', blocked: false },
    ],
  },
  {
    day: 'Sat, 26 Dec',
    open: true,
    slots: [
      { time: '10:00 am', blocked: false },
      { time: '11:00 am', blocked: false },
      { time: '12:00 pm', blocked: false },
    ],
  },
];

export const defaultVehicles: Vehicle[] = [
  {
    id: 'v1',
    reg: 'GJ-06-AB-1234',
    type: 'AC',
    status: 'available',
    driverName: 'SURESH SOLANKI',
    paramedic: 'ANIL RATHOD',
    base: 800,
    perKm: 25,
    waitingPerHour: 250,
    rcValid: true,
    insuranceValid: true,
    permitValid: true,
    fitnessValid: true,
    pucValid: true,
    photosInside: true,
    photosOutside: true,
    vahanVerified: true,
  },
  {
    id: 'v2',
    reg: 'GJ-06-CD-5678',
    type: 'ICU',
    status: 'on_trip',
    driverName: 'RAKESH VAGHELA',
    paramedic: 'DR. NIKITA DAVE',
    base: 2200,
    perKm: 45,
    waitingPerHour: 400,
    rcValid: true,
    insuranceValid: true,
    permitValid: true,
    fitnessValid: true,
    pucValid: false,
    photosInside: true,
    photosOutside: true,
    vahanVerified: true,
  },
];

export const defaultLabSlots: LabSlot[] = [
  { id: 'ls1', area: 'Alkapuri', window: '7:00 – 8:00 am', booked: 4, max: 6, on: true },
  { id: 'ls2', area: 'Karelibaug', window: '8:00 – 9:00 am', booked: 6, max: 6, on: true },
  { id: 'ls3', area: 'Manjalpur', window: '9:00 – 10:00 am', booked: 2, max: 5, on: true },
];

export const defaultDeliverySettings: DeliverySettings = {
  radiusKm: 6,
  fee: 30,
  freeAbove: 499,
  selfPickup: true,
  open24x7: false,
  hours: '8:00 am – 10:30 pm',
};

export const defaultBranches: Branch[] = [
  { id: 'b1', name: 'Main Branch', city: 'Vadodara', address: 'Alkapuri, Vadodara', pincode: '390007', active: true },
  { id: 'b2', name: 'Karelibaug Centre', city: 'Vadodara', address: 'VIP Road, Karelibaug', pincode: '390018', active: true },
];

export const defaultBatches: PayoutBatch[] = [
  { id: 'PB-2026-48', date: '22 Dec 2026', amount: 14280, utr: 'HDFC263560194821', status: 'paid', orders: 22 },
  { id: 'PB-2026-47', date: '15 Dec 2026', amount: 11640, utr: 'HDFC263490128344', status: 'paid', orders: 18 },
];

export const defaultReviews: ReviewItem[] = [
  {
    id: 'rv1',
    patient: 'H. PATEL',
    bookingId: 'R108',
    rating: 5,
    comment: 'Prompt service and very clear explanation of reports.',
    date: '21 Dec 2026',
    serviceLabel: 'Clinic visit',
  },
  {
    id: 'rv2',
    patient: 'M. DESAI',
    bookingId: 'R094',
    rating: 4,
    comment: 'Good experience overall, slight delay in morning slot.',
    date: '18 Dec 2026',
    serviceLabel: 'Video consult',
    reply: 'Thank you for your feedback. We have added morning capacity.',
    replyAt: '18 Dec 2026',
  },
];

export const defaultDisputes: DisputeItem[] = [
  {
    id: 'DS-104',
    bookingId: 'D099',
    title: 'Delay during home visit slot',
    amount: 528.6,
    reason: 'Patient reported a 25-minute wait past the booked window.',
    status: 'open',
    raisedAt: '23 Dec 2026',
    dueBy: '26 Dec 2026',
    demoPreview: true,
  },
];

export const defaultTickets: SupportTicket[] = [
  {
    id: 'TK-812',
    subject: 'GST invoice download format',
    message: 'Requested HSN summary on monthly fee invoice.',
    date: '19 Dec 2026',
    status: 'resolved',
  },
];

export const defaultAds: PromoAd[] = [
  {
    id: 'AD-301',
    placement: 'carousel',
    position: 2,
    district: 'Vadodara',
    week: '5 Jan – 11 Jan',
    shareMode: 'shared',
    headline: 'Complete Health Checkup',
    detail: 'Same-day reports · Home collection available',
    offerLabel: '20% OFF',
    cta: 'Book now',
    target: 'Primary service',
    image: 'lab',
    price: 1500,
    status: 'approved',
    views: 4280,
    taps: 312,
    bookings: 28,
  },
  {
    id: 'AD-302',
    placement: 'offer_strip',
    position: 3,
    district: 'Vadodara',
    week: '12 Jan – 18 Jan',
    shareMode: 'shared',
    headline: 'Free Local Delivery',
    detail: 'Orders above ₹499 within 6 km',
    offerLabel: 'FREE DELIVERY',
    cta: 'Order now',
    target: 'Partner profile',
    image: 'medicines',
    price: 750,
    status: 'pending',
    views: 0,
    taps: 0,
    bookings: 0,
  },
];

export const categories: Record<CategoryId, Category> = {
  // ---------------- Release 1 Core (Modules 3, 4, 6, 16)
  doctor: {
    id: 'doctor',
    sowModule: 'Module 3',
    title: 'Doctor or specialist',
    shortTitle: 'Doctors',
    blurb: 'Video, audio, chat, clinic OPD & home visits',
    image: 'doctors',
    release: 1,
    engine: 'Appointment',
    autoCheckNote: 'ABDM HPR check runs automatically where available.',
    complianceNote: 'Fees use fixed platform technology/listing fee wording per NMC rules.',
    docs: [
      ...identity,
      { id: 'degree', title: 'Degree certificate' },
      licence('council', 'Medical council registration'),
      licence('doctor_clinic_reg', 'Clinic registration (OPD)'),
    ],
    verification: {
      authority: 'State Medical Council, NMC and ABDM HPR',
      fields: [
        { key: 'councilRegNo', label: 'Medical council registration no.', placeholder: 'G-45821', required: true },
        { key: 'councilState', label: 'Issuing medical council state', placeholder: 'Gujarat Medical Council', required: true },
        { key: 'hprId', label: 'ABDM HPR ID (optional)', placeholder: '12-3456-7890-1234' },
        { key: 'qualificationYear', label: 'MBBS / PG completion year', placeholder: '2014', kind: 'number' },
      ],
      checks: [
        'Doctor registration verified against state medical council',
        'Degree matches declared specialty',
        'Clinic address proof matches OPD location',
      ],
    },
    modeOptions: ['Video', 'Audio', 'Chat', 'Clinic OPD', 'Home visit'],
    setupFields: [
      { key: 'specialty', label: 'Primary specialty', placeholder: 'General Medicine', required: true },
      { key: 'subSpecialty', label: 'Sub-specialty', placeholder: 'Diabetes & Internal Care' },
      { key: 'regNo', label: 'Medical council registration no.', placeholder: 'G-45821' },
      { key: 'experience', label: 'Years of experience', placeholder: '10', kind: 'number' },
      { key: 'followUpDays', label: 'Free follow-up window (days)', placeholder: '7', kind: 'number' },
      { key: 'slotMinutes', label: 'Tele / OPD slot length (min)', placeholder: '15', kind: 'number' },
    ],
    servicesTitle: 'Consultation fees',
    services: [
      service('Video consultation', 500, { followUpDays: 7, slotMinutes: 15 }),
      service('Audio consultation', 400, { followUpDays: 7, slotMinutes: 15 }),
      service('Chat consultation', 300, { followUpDays: 7, slotMinutes: 15 }),
      service('Clinic visit', 600, { followUpDays: 7, slotMinutes: 15 }),
      service('Home visit', 1200, { followUpDays: 7, slotMinutes: 120 }),
    ],
    staffTitle: 'Desk staff',
    staff: [
      { id: 's1', name: 'NEHA SHAH', role: 'Desk staff', phone: '9825011223', status: 'available', tasksDone: 142, onTimePct: 98, rating: 4.9, invited: true, docs: { police: true } },
    ],
    bookings: [
      job('D101', 'video', 'RAMESH PATEL, 64', 'Sugar review. Two reports shared', 'Today 11:00 am', 500, '4821', {
        beneficiary: 'Self', paymentMode: 'Online', distanceKm: 0, responseSeconds: 180, consentAccepted: true, sharedDocs: ['HbA1c Report (Dec 2026)', 'Lipid Profile (Nov 2026)'], followUpDays: 7,
        customerName: 'Ramesh Patel', customerPhone: '+91 98250 31402', ageGender: '64 yrs · Male', bloodGroup: 'O+', emergencyContact: 'Kiran Patel (Son) · +91 98250 31403', dispatchNote: 'Patient prefers Gujarati or Hindi during video call.',
      }),
      job('D102', 'clinic', 'PRIYA MEHTA, 31', 'Fever for three days', 'Today 12:30 pm', 600, '7310', {
        beneficiary: 'Self', paymentMode: 'Online', address: 'Alkapuri Clinic OPD', responseSeconds: 180, consentAccepted: true, followUpDays: 7,
        customerName: 'Priya Mehta', customerPhone: '+91 98250 55820', ageGender: '31 yrs · Female', bloodGroup: 'B+', pickupAddress: 'Alkapuri Clinic OPD', landmark: 'Opposite Concord Tower, ground floor', dispatchNote: 'Walk-in check-in via 4-digit OTP at reception.',
      }),
      job('D103', 'home', 'KANTABEN JOSHI, 78', 'Knee pain, cannot travel', 'Today 4:00 to 6:00 pm', 1200, '2958', {
        beneficiary: 'Family member', paymentMode: 'Cash on delivery', distanceKm: 3.4, address: '12, Shanti Nagar, Karelibaug', responseSeconds: 180, consentAccepted: true, sharedDocs: ['X-Ray Knee (Oct 2026)'], followUpDays: 7,
        customerName: 'Kantaben Joshi', customerPhone: '+91 98250 67214', ageGender: '78 yrs · Female', bloodGroup: 'A+', emergencyContact: 'Harish Joshi (Son) · +91 98250 67215', pickupAddress: '12, Shanti Nagar Society, Karelibaug', landmark: 'Near Water Tank, ground floor corner house', dispatchNote: 'Senior patient, limited mobility. Ring bell twice.',
      }),
      job('D104', 'video', 'SANJAY DESAI, 46', 'Chest tightness, urgent callback', 'Now', 500, '6412', {
        beneficiary: 'Self', paymentMode: 'Online', distanceKm: 0, responseSeconds: 90, consentAccepted: true, followUpDays: 7,
        customerName: 'Sanjay Desai', customerPhone: '+91 98250 88412', ageGender: '46 yrs · Male', bloodGroup: 'AB+', emergencyContact: 'Neha Desai (Wife) · +91 98250 88413', dispatchNote: 'Reported mild chest tightness since morning. Prioritize callback.',
      }),
    ],
  },
  pharmacy: {
    id: 'pharmacy',
    sowModule: 'Module 4',
    title: 'Retail pharmacy',
    shortTitle: 'Pharmacy',
    blurb: 'Prescription check, quotes, packing & delivery',
    image: 'medicines',
    release: 1,
    engine: 'Order and delivery',
    autoCheckNote: 'Drug licence and GSTIN are verified against state registries.',
    complianceNote: 'Schedule X and narcotic medicines are strictly blocked from online sale.',
    docs: [
      ...identity,
      licence('drug', 'Retail drug licence (Form 20/21)'),
      { id: 'pharmacist', title: 'Pharmacist certificate' },
    ],
    verification: {
      authority: 'State Drug Control Department (FDA) and GST',
      fields: [
        { key: 'drugLicenceNo', label: 'Retail drug licence no. (Form 20/21)', placeholder: 'GJ-VAD-20-12345', required: true },
        { key: 'pharmacistRegNo', label: 'State pharmacist council reg. no.', placeholder: 'GSP-22841', required: true },
        { key: 'pharmacistName', label: 'Supervising pharmacist name', placeholder: 'R. Patel', required: true },
        { key: 'gstin', label: 'Pharmacy GSTIN', placeholder: '24AABCU9603R1ZM' },
      ],
      checks: [
        'Form 20/21 retail licence active for store address',
        'Qualified pharmacist assigned during operating hours',
        'Schedule X medicines blocked from online catalogue',
      ],
    },
    modeOptions: ['Home delivery', 'Store pickup', 'Prescription quotes', '24x7 open'],
    setupFields: [
      { key: 'drugLicenceNo', label: 'Drug licence number (Form 20/21)', placeholder: 'GJ-VAD-20-12345', required: true },
      { key: 'pharmacistName', label: 'Registered pharmacist name', placeholder: 'R. PATEL' },
      { key: 'radiusKm', label: 'Delivery radius (km)', placeholder: '6', kind: 'number' },
      { key: 'deliveryFee', label: 'Standard delivery fee (₹)', placeholder: '30', kind: 'number' },
      { key: 'freeAbove', label: 'Free delivery above (₹)', placeholder: '499', kind: 'number' },
      { key: 'hours', label: 'Store timings', placeholder: '8:00 am – 10:30 pm' },
    ],
    servicesTitle: 'Catalogue and delivery',
    services: [
      service('Metformin 500 mg', 48, { salt: 'Metformin HCl', strength: '500 mg', pack: '15 tabs', mrp: 54, discountPct: 11, rxRequired: true }),
      service('Atorvastatin 10 mg', 92, { salt: 'Atorvastatin', strength: '10 mg', pack: '10 tabs', mrp: 108, discountPct: 15, rxRequired: true }),
      service('Telmisartan 40 mg', 110, { salt: 'Telmisartan', strength: '40 mg', pack: '15 tabs', mrp: 130, discountPct: 15, rxRequired: true }),
      service('Home delivery charge', 30),
      service('Store pickup', 0),
    ],
    staffTitle: 'Delivery riders',
    staff: [
      { id: 'r1', name: 'IMRAN SHAIKH', role: 'Delivery rider', phone: '9825044551', status: 'on_task', codHeld: 1850, codLimit: 2500, tasksDone: 214, onTimePct: 96, rating: 4.8, vehicleReg: 'GJ-06-XY-1122', invited: true, docs: { dl: true, rc: true, insurance: true, police: true } },
      { id: 'r2', name: 'ROHAN PARMAR', role: 'Delivery rider', phone: '9825044552', status: 'available', codHeld: 2600, codLimit: 2500, tasksDone: 168, onTimePct: 93, rating: 4.6, vehicleReg: 'GJ-06-ZZ-8841', invited: true, docs: { dl: true, rc: true, insurance: true, police: false } },
    ],
    bookings: [
      job('P201', 'order', 'Prescription from Alkapuri', '1.2 km. Home delivery', 'Today 10:40 am', 0, '6104', {
        beneficiary: 'Family member', paymentMode: 'Online', distanceKm: 1.2, responseSeconds: 180, address: '402, Lotus Residency, Alkapuri', sharedDocs: ['Prescription photo (Rx)'], rxDecision: 'pending', batchNo: 'MF2608B', expiry: '08/2028', items: ['Metformin 500 mg, 60 tablets', 'Atorvastatin 10 mg, 30 tablets'],
        customerName: 'Vikram Shah', customerPhone: '+91 98250 19283', ageGender: '52 yrs · Male', pickupAddress: '402, Lotus Residency, Alkapuri', landmark: 'Near Express Hotel, lift available', dispatchNote: 'Call before arriving. Share delivery OTP at door.',
      }),
      job('P202', 'order', 'Insulin refill from Gotri', '2.4 km. Cold-chain pack', 'Now', 840, '3198', {
        beneficiary: 'Self', paymentMode: 'Online', distanceKm: 2.4, responseSeconds: 90, address: '19, Silver Oak, Gotri Road', sharedDocs: ['Prescription photo (Rx)'], rxDecision: 'pending', items: ['Insulin Glargine pen, 2 pcs'],
        customerName: 'Meera Joshi', customerPhone: '+91 98250 44910', ageGender: '58 yrs · Female', pickupAddress: '19, Silver Oak Bungalows, Gotri Road', landmark: 'Opposite Yash Complex, black gate', dispatchNote: 'Keep inside ice-pack cold bag until handover.',
      }),
      job('P203', 'order', 'Senior care order, Karelibaug', '3.1 km. Home delivery', 'Today 11:30 am', 625, '7721', {
        beneficiary: 'Family member', paymentMode: 'Cash on delivery', distanceKm: 3.1, responseSeconds: 180, address: '8, Nutan Nagar, Karelibaug', rxDecision: 'pending', items: ['Telmisartan 40 mg, 30 tablets', 'Aspirin 75 mg, 30 tablets'],
        customerName: 'Deepak Nair', customerPhone: '+91 98250 72341', ageGender: '71 yrs · Male', emergencyContact: 'Asha Nair · +91 98250 72342', pickupAddress: '8, Nutan Nagar, Karelibaug', landmark: 'Behind Ambalal Park, ground floor', dispatchNote: 'Collect ₹625 cash (keep change for ₹2,000 if possible).',
      }),
      job('P204', 'order', 'Pediatric fever kit, Manjalpur', '4.0 km. Store pickup', 'Today 12:15 pm', 310, '5409', {
        beneficiary: 'Family member', paymentMode: 'Online', distanceKm: 4.0, responseSeconds: 180, address: 'Manjalpur Pickup Counter', rxDecision: 'pending', items: ['Paracetamol syrup 100 ml', 'ORS sachets, 5 pcs'],
        customerName: 'Pooja Chauhan', customerPhone: '+91 98250 61804', ageGender: '5 yrs · Child (via parent)', pickupAddress: 'Manjalpur Pharmacy Counter', landmark: 'Near Eva Mall main entrance', dispatchNote: 'Self-pickup. Verify 4-digit code at counter.',
      }),
    ],
  },
  laboratory: {
    id: 'laboratory',
    sowModule: 'Module 6',
    title: 'Pathology laboratory',
    shortTitle: 'Lab',
    blurb: 'Tests, health packages, home pickup & reports',
    image: 'lab',
    release: 1,
    engine: 'Appointment',
    autoCheckNote: 'ABDM HFR and NABL accreditations are verified where available.',
    docs: [
      ...identity,
      licence('clinical', 'Clinical establishment or NABL certificate'),
      { id: 'pathologist', title: 'Pathologist degree (MD)' },
      licence('lab_bmw', 'Bio-medical waste authorisation'),
    ],
    verification: {
      authority: 'NABL, Clinical Establishment Authority and ABDM HFR',
      fields: [
        { key: 'labRegNo', label: 'Clinical establishment or NABL no.', placeholder: 'NABL-MC-4812', required: true },
        { key: 'pathologistRegNo', label: 'Signing MD pathologist reg. no.', placeholder: 'G-39110', required: true },
        { key: 'bmwAuthNo', label: 'Bio-medical waste authorisation no.', placeholder: 'GPCB-BMW-9021' },
      ],
      checks: [
        'MD Pathologist verified to sign digital reports',
        'Sample transport cold-chain SOP confirmed',
        'NABL scope checked for advertised tests',
      ],
    },
    modeOptions: ['Home sample collection', 'Lab centre walk-in', 'Health packages', 'Same-day reports'],
    setupFields: [
      { key: 'labRegNo', label: 'Clinical establishment / NABL no.', placeholder: 'NABL-MC-4812', required: true },
      { key: 'pathologist', label: 'Signing pathologist (MD)', placeholder: 'DR. S. MEHTA' },
      { key: 'homeCharge', label: 'Home collection charge (₹)', placeholder: '80', kind: 'number' },
      { key: 'reportSla', label: 'Standard report time', placeholder: '12 hours' },
    ],
    servicesTitle: 'Tests and packages',
    services: [
      service('Complete blood count', 300, { sampleType: 'EDTA blood', fasting: false, reportTime: '6 hours', homeCollection: true, homeCharge: 80 }),
      service('HbA1c', 450, { sampleType: 'EDTA blood', fasting: false, reportTime: '8 hours', homeCollection: true, homeCharge: 80 }),
      service('Lipid profile', 600, { sampleType: 'Serum', fasting: true, reportTime: '12 hours', homeCollection: true, homeCharge: 80 }),
      service('Thyroid T3 T4 TSH', 500, { sampleType: 'Serum', fasting: false, reportTime: '12 hours', homeCollection: true, homeCharge: 80 }),
      service('Diabetes Care Package', 999, { isPackage: true, testsIncluded: ['HbA1c', 'Fasting Glucose', 'Lipid profile'], sampleType: 'Blood + Serum', fasting: true, reportTime: '12 hours', homeCollection: true, homeCharge: 0 }),
    ],
    staffTitle: 'Phlebotomists',
    staff: [
      { id: 'l1', name: 'KAVYA NAIR', role: 'Phlebotomist', phone: '9825099881', status: 'available', codHeld: 650, codLimit: 3000, tasksDone: 319, onTimePct: 99, rating: 4.9, invited: true, docs: { dl: true, police: true } },
    ],
    bookings: [
      job('L301', 'lab', 'MAHESH PATEL, 62', 'HbA1c, Lipid profile. Home collection, fasting', 'Tomorrow 7:30 am', 1050, '5573', {
        beneficiary: 'Self', paymentMode: 'Online', distanceKm: 2.8, responseSeconds: 180, address: '18, Gokul Society, Karelibaug', sharedDocs: ['Doctor lab advice note'], offlineOtp: true,
        customerName: 'Mahesh Patel', customerPhone: '+91 98250 93211', ageGender: '62 yrs · Male', bloodGroup: 'O+', pickupAddress: '18, Gokul Society, Karelibaug', landmark: 'Near Muktanand Circle, 1st floor', dispatchNote: 'Patient will be fasting. Carry EDTA & serum tubes.',
      }),
      job('L302', 'lab', 'ANITA SHAH, 39', 'CBC, Dengue NS1. Urgent pickup', 'Now', 950, '8824', {
        beneficiary: 'Self', paymentMode: 'Online', distanceKm: 1.9, responseSeconds: 90, address: '302, Green View, Alkapuri', offlineOtp: true,
        customerName: 'Anita Shah', customerPhone: '+91 98250 40729', ageGender: '39 yrs · Female', bloodGroup: 'B+', pickupAddress: '302, Green View Apartments, Alkapuri', landmark: 'Behind Chakli Circle, lift works', dispatchNote: 'Urgent dengue sample. Process same day.',
      }),
      job('L303', 'lab', 'R. TRIVEDI, 54', 'Thyroid T3 T4 TSH. Home collection', 'Today 11:00 am', 580, '4016', {
        beneficiary: 'Family member', paymentMode: 'Cash on delivery', distanceKm: 3.6, address: '22, Samarpan Park, Gotri', offlineOtp: true,
        customerName: 'Rajesh Trivedi', customerPhone: '+91 98250 28561', ageGender: '54 yrs · Male', bloodGroup: 'A-', pickupAddress: '22, Samarpan Park, Gotri', landmark: 'Next to SBI ATM, gate B', dispatchNote: 'Collect ₹580 on pickup. Verify offline OTP.',
      }),
      job('L304', 'lab', 'DIABETES CARE PACKAGE', 'Fasting glucose, HbA1c, Lipid profile', 'Tomorrow 8:00 am', 999, '6635', {
        beneficiary: 'Self', paymentMode: 'Online', distanceKm: 4.2, address: '7, Shreyas Society, Manjalpur', offlineOtp: true,
        customerName: 'Sonal Bhatt', customerPhone: '+91 98250 51908', ageGender: '49 yrs · Female', bloodGroup: 'O-', pickupAddress: '7, Shreyas Society, Manjalpur', landmark: 'Near Tulsidham Crossroads', dispatchNote: 'No breakfast before collection. Bring cold-chain box.',
      }),
    ],
  },
  ambulance: {
    id: 'ambulance',
    sowModule: 'Module 16',
    title: 'Ambulance service',
    shortTitle: 'Ambulance',
    blurb: 'Private fleet, ICU/AC rate card & emergency trips',
    image: 'ambulance',
    release: 1,
    engine: 'Trip dispatch',
    autoCheckNote: 'Vahan check runs automatically on vehicle RC, fitness and permit.',
    complianceNote: 'Private service only — never surge priced and separate from govt 108/112.',
    docs: [
      ...identity,
      licence('amb_rc', 'Ambulance vehicle RC'),
      licence('amb_insurance', 'Ambulance vehicle insurance'),
      licence('amb_permit', 'RTO ambulance permit and fitness'),
      licence('amb_puc', 'PUC certificate'),
      licence('amb_dl', 'Ambulance driver licence'),
    ],
    verification: {
      authority: 'Regional Transport Office (Vahan) and Medical Fleet Check',
      fields: [
        { key: 'primaryVehicleRc', label: 'Primary ambulance RC number', placeholder: 'GJ-06-AB-1234', required: true },
        { key: 'rtoPermitNo', label: 'RTO commercial permit number', placeholder: 'GJ-AMB-2026-441', required: true },
        { key: 'vehicleGrade', label: 'Support grade (Basic, AC, or ICU)', placeholder: 'AC with oxygen', required: true },
        { key: 'driverBadgeNo', label: 'Primary driver badge or DL no.', placeholder: 'GJ06 20190012345' },
      ],
      checks: [
        'RC, permit, insurance and PUC matched via Vahan',
        'Inside and outside vehicle photos reviewed',
        'Fixed base and per-km rates confirmed (no surge)',
      ],
    },
    modeOptions: ['Regular ambulance', 'AC ambulance', 'ICU ambulance', 'Scheduled transfers'],
    setupFields: [
      { key: 'fleetSize', label: 'Number of vehicles', placeholder: '2', kind: 'number', required: true },
      { key: 'dispatchPhone', label: '24x7 dispatch phone', placeholder: '9825077665', required: true },
      { key: 'baseCharge', label: 'Base charge (₹)', placeholder: '800', kind: 'number' },
      { key: 'perKm', label: 'Rate per km (₹)', placeholder: '25', kind: 'number' },
      { key: 'waitingRate', label: 'Waiting charge / hour (₹)', placeholder: '250', kind: 'number' },
    ],
    servicesTitle: 'Rate card',
    services: [
      service('Base charge', 800, { waitingPerHour: 250 }),
      service('Per kilometre', 25),
      service('Oxygen support', 300),
      service('ICU equipment', 2000),
      service('Paramedic onboard', 500),
    ],
    staffTitle: 'Drivers and vehicles',
    staff: [
      { id: 'v1', name: 'SURESH SOLANKI, GJ-06-AB-1234', role: 'Driver', phone: '9825077665', status: 'available', codHeld: 1200, codLimit: 5000, tasksDone: 88, onTimePct: 97, rating: 4.9, vehicleReg: 'GJ-06-AB-1234', invited: true, docs: { dl: true, rc: true, insurance: true, police: true } },
    ],
    bookings: [
      job('A401', 'trip', 'Manjalpur to SSG Hospital', '7 km. AC ambulance, oxygen needed', 'Now', 1275, '9042', {
        beneficiary: 'Family member', paymentMode: 'Cash on delivery', distanceKm: 7, actualKm: 7, waitingCharge: 0, tollCharge: 0, responseSeconds: 60, address: 'Manjalpur Main Road → SSG Hospital', offlineOtp: true,
        customerName: 'Devendra Solanki', customerPhone: '+91 98250 41209', ageGender: '67 yrs · Male', bloodGroup: 'O+', emergencyContact: 'Sunita Solanki (Wife) · +91 98250 41210', pickupAddress: '14, Saraswati Complex, Manjalpur Main Road', dropAddress: 'SSG Hospital Emergency Gate, Jail Road', landmark: 'Near Manjalpur Police Station, ground floor gate', dispatchNote: 'Breathing difficulty. Keep oxygen cylinder ready and bring stretcher.',
      }),
      job('A402', 'trip', 'Alkapuri to Sterling ICU', '5.2 km. ICU ambulance, paramedic', 'Now', 2930, '4815', {
        beneficiary: 'Family member', paymentMode: 'Online', distanceKm: 5.2, actualKm: 5.2, waitingCharge: 0, tollCharge: 0, responseSeconds: 60, address: 'R.C. Dutt Road, Alkapuri → Sterling Hospital', offlineOtp: true,
        customerName: 'Kishore Patel', customerPhone: '+91 98250 77821', ageGender: '59 yrs · Male', bloodGroup: 'B+', emergencyContact: 'Rohan Patel (Son) · +91 98250 77822', pickupAddress: '204, Silver Arcade, R.C. Dutt Road, Alkapuri', dropAddress: 'Sterling Hospital ICU Wing, Race Course Circle', landmark: 'Opposite Welcome Hotel, wide service ramp', dispatchNote: 'Cardiac monitor & paramedic onboard required. Relative accompanying.',
      }),
      job('A403', 'trip', 'Gotri to Bhailal Amin', '6.4 km. Oxygen support transfer', 'Today 11:15 am', 1260, '7293', {
        beneficiary: 'Self', paymentMode: 'Online', distanceKm: 6.4, actualKm: 6.4, waitingCharge: 0, tollCharge: 0, responseSeconds: 90, address: 'Gotri Lake Road → Bhailal Amin Hospital', offlineOtp: true,
        customerName: 'Nalini Vyas', customerPhone: '+91 98250 63014', ageGender: '73 yrs · Female', bloodGroup: 'A+', emergencyContact: 'Mitali Vyas (Daughter) · +91 98250 63015', pickupAddress: '9, Hari Om Nagar, Gotri Lake Road', dropAddress: 'Bhailal Amin General Hospital, Gorwa', landmark: 'Beside Gotri Garden, gate 2', dispatchNote: 'Scheduled transfer with wheelchair and oxygen support.',
      }),
      job('A404', 'trip', 'Karelibaug to Baroda Heart', '4.1 km. Regular AC stretcher', 'Today 12:00 pm', 902, '3568', {
        beneficiary: 'Family member', paymentMode: 'Cash on delivery', distanceKm: 4.1, actualKm: 4.1, waitingCharge: 0, tollCharge: 0, responseSeconds: 120, address: 'VIP Road, Karelibaug → Baroda Heart Institute', offlineOtp: true,
        customerName: 'Prakash Rao', customerPhone: '+91 98250 90544', ageGender: '55 yrs · Male', bloodGroup: 'AB+', emergencyContact: 'Lata Rao (Wife) · +91 98250 90545', pickupAddress: '31, Amrapali Society, VIP Road, Karelibaug', dropAddress: 'Baroda Heart Institute, Old Padra Road', landmark: 'Opposite Bright School, security gate', dispatchNote: 'Collect ₹902 cash at drop. Carry folding stretcher.',
      }),
    ],
  },

  // ---------------- All Remaining Partner SOW Services (Modules 5, 7–15, 17–19)
  wholesale_pharmacy: {
    id: 'wholesale_pharmacy',
    sowModule: 'Module 5',
    title: 'Wholesale pharmacy',
    shortTitle: 'Wholesale',
    blurb: 'B2B bulk medicine supply & warehouse orders',
    image: 'package',
    release: 2,
    engine: 'Order and delivery',
    autoCheckNote: 'Wholesale Form 20B/21B and GSTIN checked before B2B orders open.',
    docs: [...identity, licence('wholesale_drug', 'Wholesale drug licence (Form 20B/21B)'), licence('wholesale_gst', 'Wholesale GST certificate')],
    verification: {
      authority: 'State Drug Control Department and GST Portal',
      fields: [
        { key: 'form20bNo', label: 'Form 20B / 21B licence number', placeholder: 'GJ-W-20B-7741', required: true },
        { key: 'warehouseGstin', label: 'Warehouse GSTIN', placeholder: '24AABCU9603R1ZM', required: true },
        { key: 'coldChainRef', label: 'Cold-chain storage capacity', placeholder: '2°C–8°C walk-in room' },
      ],
      checks: [
        'Wholesale licence matches warehouse address',
        'B2B GST invoicing and batch tracking enabled',
        'Valid only for orders from licensed buyers',
      ],
    },
    modeOptions: ['B2B bulk supply', 'Hospital supply', 'Cold-chain stock', 'Credit terms'],
    setupFields: [
      { key: 'licenceNo', label: 'Form 20B / 21B licence no.', required: true },
      { key: 'moq', label: 'Minimum order value (₹)', placeholder: '10000', kind: 'number' },
      { key: 'dispatchSla', label: 'Dispatch turnaround', placeholder: '24 hours' },
      { key: 'creditDays', label: 'B2B credit window (days)', placeholder: '15', kind: 'number' },
    ],
    servicesTitle: 'Wholesale terms',
    services: [service('Bulk carton dispatch', 0), service('Cold-chain courier', 350)],
    staffTitle: 'Warehouse & dispatch team',
    staff: [],
    bookings: [],
  },
  radiology: {
    id: 'radiology',
    sowModule: 'Module 7',
    title: 'Radiology and imaging',
    shortTitle: 'Radiology',
    blurb: 'X-ray, ultrasound, CT, MRI & digital scan reports',
    image: 'xray',
    release: 2,
    engine: 'Appointment',
    autoCheckNote: 'AERB / PCPNDT registration checked by compliance team.',
    complianceNote: 'No sex-determination references or promotions permitted (PCPNDT Act).',
    docs: [...identity, licence('aerb', 'AERB radiation safety approval'), licence('rad_pcpndt', 'PCPNDT registration (if USG)'), { id: 'radiologist', title: 'MD Radiology qualification' }],
    verification: {
      authority: 'AERB (e-LORA) and District PCPNDT Authority',
      fields: [
        { key: 'aerbSiteId', label: 'AERB centre / e-LORA ID', placeholder: 'AERB-GJ-2219', required: true },
        { key: 'pcpndtRegNo', label: 'PCPNDT registration no. (if USG)', placeholder: 'VAD-PCPNDT-412' },
        { key: 'radiologistRegNo', label: 'MD Radiologist council reg. no.', placeholder: 'G-31890', required: true },
      ],
      checks: [
        'AERB radiation safety approval valid for installed machines',
        'PCPNDT certificate on file for ultrasound scans',
        'No sex-determination wording allowed anywhere',
      ],
    },
    modeOptions: ['X-Ray', 'Ultrasound', 'CT Scan', 'MRI', 'Portable ECG/X-Ray'],
    setupFields: [
      { key: 'aerbNo', label: 'AERB / Centre registration no.', required: true },
      { key: 'radiologist', label: 'Lead radiologist name', placeholder: 'DR. P. JOSHI' },
      { key: 'reportTime', label: 'Report turnaround time', placeholder: '6 hours' },
      { key: 'contrastFee', label: 'Contrast add-on fee (₹)', placeholder: '1500', kind: 'number' },
    ],
    servicesTitle: 'Scans and pricing',
    services: [service('Digital X-Ray (Chest)', 450), service('Ultrasound (Abdomen)', 1200), service('CT Scan (Brain)', 3500)],
    staffTitle: 'Technicians',
    staff: [],
    bookings: [],
  },
  blood_bank: {
    id: 'blood_bank',
    sowModule: 'Module 8',
    title: 'Blood bank',
    shortTitle: 'Blood bank',
    blurb: 'Live blood component stock & emergency requests',
    image: 'drop',
    release: 2,
    engine: 'Request and quote',
    autoCheckNote: 'State drug control Form 28C licence verified with compliance team.',
    complianceNote: 'Never display paid ads on blood request flows.',
    docs: [...identity, licence('blood_lic', 'Blood bank licence (Form 28C)'), { id: 'mo_cert', title: 'Medical officer qualification' }],
    verification: {
      authority: 'State Drug Control (Form 28C) and NBTC',
      fields: [
        { key: 'form28cNo', label: 'Form 28C licence number', placeholder: 'GJ-BB-28C-109', required: true },
        { key: 'medicalOfficerReg', label: 'Medical officer reg. number', placeholder: 'G-28412', required: true },
        { key: 'componentScope', label: 'Approved blood components', placeholder: 'Whole blood, PRBC, Platelets, FFP', required: true },
      ],
      checks: [
        'Form 28C licence valid and not under suspension',
        '24x7 emergency desk contact verified by test call',
        'Paid ads blocked on blood bank requests',
      ],
    },
    modeOptions: ['Whole blood', 'Packed RBC', 'Platelets (RDP/SDP)', 'Fresh frozen plasma', '24x7 desk'],
    setupFields: [
      { key: 'licenceNo', label: 'Form 28C licence number', required: true },
      { key: 'deskPhone', label: '24x7 emergency desk phone', placeholder: '9825012345', required: true },
      { key: 'processingFee', label: 'Standard processing fee / unit (₹)', placeholder: '1450', kind: 'number' },
      { key: 'stockNotes', label: 'Current critical stock note', placeholder: 'All groups available except O-', kind: 'multiline' },
    ],
    servicesTitle: 'Components and fees',
    services: [service('Whole blood unit', 1450), service('Packed RBC unit', 1550), service('Platelets (RDP)', 1100)],
    staffTitle: 'Coordinators',
    staff: [],
    bookings: [],
  },
  ivf: {
    id: 'ivf',
    sowModule: 'Module 9',
    title: 'IVF and fertility',
    shortTitle: 'IVF',
    blurb: 'Fertility consults, ART packages & diagnostics',
    image: 'babybottle',
    release: 2,
    engine: 'Appointment',
    autoCheckNote: 'ART Act clinic registration required before going live.',
    complianceNote: 'No success-rate guarantees or sex-selection claims (ART & PCPNDT Acts).',
    docs: [...identity, licence('art_reg', 'ART Act clinic registration'), licence('ivf_pcpndt', 'PCPNDT registration'), { id: 'specialist', title: 'Fertility specialist degree' }],
    verification: {
      authority: 'State Appropriate Authority (ART Act 2021) and PCPNDT',
      fields: [
        { key: 'artActNo', label: 'ART Act registration number', placeholder: 'ART-GJ-2025-074', required: true },
        { key: 'ivfPcpndtNo', label: 'Centre PCPNDT registration no.', placeholder: 'VAD-PCPNDT-908', required: true },
        { key: 'embryologistQual', label: 'Senior embryologist qualification', placeholder: 'MSc Clinical Embryology', required: true },
      ],
      checks: [
        'ART clinic registration confirmed active',
        'PCPNDT compliance verified for scans and procedures',
        'No guaranteed success or sex-selection claims',
      ],
    },
    modeOptions: ['Consultation', 'IUI cycle', 'IVF cycle', 'Counselling'],
    setupFields: [
      { key: 'artNo', label: 'ART registration number', required: true },
      { key: 'leadDoctor', label: 'Lead fertility specialist', placeholder: 'DR. K. SHAH' },
      { key: 'consultFee', label: 'Consultation fee (₹)', placeholder: '1000', kind: 'number' },
      { key: 'packageRange', label: 'Cycle package starting price (₹)', placeholder: '95000', kind: 'number' },
    ],
    servicesTitle: 'Consults and packages',
    services: [service('Fertility consultation', 1000), service('IUI cycle package', 15000), service('IVF cycle package', 95000)],
    staffTitle: 'Care coordinators',
    staff: [],
    bookings: [],
  },
  oxygen: {
    id: 'oxygen',
    sowModule: 'Module 10',
    title: 'Oxygen supply',
    shortTitle: 'Oxygen',
    blurb: 'Cylinders, concentrators, rentals & refills',
    image: 'inhaler',
    release: 2,
    engine: 'Rental, deposit and refill',
    autoCheckNote: 'Medical gas handling licence & deposit policy verified.',
    complianceNote: 'Refundable deposits belong to the user — platform fee applies only to rent/refill.',
    docs: [...identity, licence('gas_lic', 'Medical gas supply licence'), { id: 'safety', title: 'PESO / safety compliance' }],
    verification: {
      authority: 'PESO and Medical Gas Safety Authority',
      fields: [
        { key: 'pesoGasLic', label: 'PESO / medical gas licence no.', placeholder: 'PESO-G-5540', required: true },
        { key: 'hydroTestDate', label: 'Last cylinder hydro-test date', placeholder: '10/2026', required: true },
        { key: 'purityRef', label: 'Oxygen purity certificate ref.', placeholder: 'IP 99.5% batch ref' },
      ],
      checks: [
        'Medical grade oxygen purity documentation verified',
        'Refundable deposit policy clearly disclosed to users',
        'Emergency delivery contact verified',
      ],
    },
    modeOptions: ['Cylinder refill', 'B-type rental', 'D-type rental', 'Concentrator 5L/10L', '24x7 emergency'],
    setupFields: [
      { key: 'gasLicNo', label: 'Medical gas licence number', required: true },
      { key: 'deposit', label: 'Refundable deposit (₹)', placeholder: '3000', kind: 'number' },
      { key: 'refillFee', label: 'Refill price (₹)', placeholder: '550', kind: 'number' },
      { key: 'dailyRent', label: 'Concentrator daily rent (₹)', placeholder: '450', kind: 'number' },
      { key: 'deliveryRadius', label: 'Service radius (km)', placeholder: '12', kind: 'number' },
    ],
    servicesTitle: 'Units and deposits',
    services: [service('B-type oxygen refill', 350), service('D-type oxygen refill', 550), service('5L concentrator / day', 450)],
    staffTitle: 'Delivery technicians',
    staff: [],
    bookings: [],
  },
  nursing: {
    id: 'nursing',
    sowModule: 'Module 11',
    title: 'Nursing and caretakers',
    shortTitle: 'Nursing',
    blurb: 'Home nurses, attendants & Home ICU shifts',
    image: 'homevisit',
    release: 2,
    engine: 'Shift and package',
    autoCheckNote: 'Agency registration & staff police verification checked.',
    docs: [...identity, licence('agency_reg', 'Nursing agency registration'), { id: 'police', title: 'Staff police verification policy' }],
    verification: {
      authority: 'State Nursing Council and Local Agency Registration',
      fields: [
        { key: 'agencyRegNo', label: 'Agency registration / Shop Act no.', placeholder: 'VAD-AG-8812', required: true },
        { key: 'supervisorNurseNo', label: 'Supervising nurse council no.', placeholder: 'GNC-19402', required: true },
        { key: 'policeCheckCount', label: 'Police-verified staff count', placeholder: '12', kind: 'number', required: true },
      ],
      checks: [
        'Supervising nurse credentials checked',
        'Identity and police verification policy confirmed',
        'Shift handover rules and pricing clearly stated',
      ],
    },
    modeOptions: ['12-hr day shift', '12-hr night shift', '24-hr live-in', 'GNM / BSc Nurse', 'Attendant / Caretaker'],
    setupFields: [
      { key: 'agencyReg', label: 'Agency registration number', required: true },
      { key: 'nurseRate', label: 'Qualified nurse 12h shift (₹)', placeholder: '1200', kind: 'number' },
      { key: 'caretakerRate', label: 'Caretaker 12h shift (₹)', placeholder: '800', kind: 'number' },
      { key: 'minDays', label: 'Minimum booking days', placeholder: '1', kind: 'number' },
    ],
    servicesTitle: 'Shifts and packages',
    services: [service('GNM Nurse (12 hr)', 1200), service('Caretaker (12 hr)', 800), service('Live-in attendant (24 hr)', 1400)],
    staffTitle: 'Nurses & caretakers',
    staff: [],
    bookings: [],
  },
  rehab: {
    id: 'rehab',
    sowModule: 'Module 12',
    title: 'Rehabilitation and physio',
    shortTitle: 'Rehab',
    blurb: 'Physiotherapy, stroke recovery & home sessions',
    image: 'bone',
    release: 2,
    engine: 'Shift and package',
    autoCheckNote: 'BPT/MPT qualification checked for clinical therapists.',
    docs: [...identity, { id: 'bpt_deg', title: 'BPT / MPT / rehab qualification' }, licence('rehab_clinic_reg', 'Rehab centre registration')],
    verification: {
      authority: 'State Allied Health Council / IAP / RCI',
      fields: [
        { key: 'therapistCouncilNo', label: 'Therapist council or IAP no.', placeholder: 'IAP-44219', required: true },
        { key: 'rehabCenterReg', label: 'Clinic registration no. (if centre)', placeholder: 'VAD-RH-209' },
        { key: 'rehabSpecialty', label: 'Clinical focus area', placeholder: 'Ortho, stroke, or neuro rehab', required: true },
      ],
      checks: [
        'BPT, MPT, or RCI qualification checked',
        'Home-visit equipment sanitisation confirmed',
        'Package session count and refund policy clear',
      ],
    },
    modeOptions: ['Home visit', 'Centre session', 'Ortho rehab', 'Neuro / Stroke rehab', 'Post-surgery package'],
    setupFields: [
      { key: 'qualification', label: 'Lead therapist qualification', placeholder: 'MPT (Ortho)', required: true },
      { key: 'sessionFee', label: 'Single session fee (₹)', placeholder: '600', kind: 'number' },
      { key: 'pack10Fee', label: '10-session package price (₹)', placeholder: '5000', kind: 'number' },
      { key: 'durationMin', label: 'Session duration (min)', placeholder: '45', kind: 'number' },
    ],
    servicesTitle: 'Sessions and packages',
    services: [service('Physiotherapy home visit', 700), service('Centre session', 500), service('10-session rehab pack', 4800)],
    staffTitle: 'Therapists',
    staff: [],
    bookings: [],
  },
  hospital: {
    id: 'hospital',
    sowModule: 'Module 13',
    title: 'Hospitals and packages',
    shortTitle: 'Hospital',
    blurb: 'Beds, emergency desk, PM-JAY & surgery packages',
    image: 'monitor',
    release: 2,
    engine: 'Directory',
    autoCheckNote: 'Clinical establishment / NABH and PM-JAY empanelment verified.',
    docs: [...identity, licence('clinical_est', 'Clinical establishment licence'), licence('nabh', 'NABH / PM-JAY certificate (if applicable)'), licence('hospital_fire_noc', 'Fire safety NOC')],
    verification: {
      authority: 'State Clinical Establishment, NABH and PM-JAY Authority',
      fields: [
        { key: 'hospitalEstNo', label: 'Clinical establishment reg. no.', placeholder: 'CEA-VAD-2024-88', required: true },
        { key: 'fireNocNo', label: 'Fire safety NOC number', placeholder: 'VMC-FIRE-3321', required: true },
        { key: 'pmjayId', label: 'PM-JAY or NABH ID (optional)', placeholder: 'HOSP-GJ-11902' },
      ],
      checks: [
        'Hospital registration and fire NOC active',
        'Emergency desk phone reachable 24x7',
        'Package inclusions and exclusions disclosed',
      ],
    },
    modeOptions: ['Emergency 24x7', 'OPD & IPD', 'ICU beds', 'PM-JAY empanelled', 'Surgery packages'],
    setupFields: [
      { key: 'estReg', label: 'Hospital registration no.', required: true },
      { key: 'totalBeds', label: 'Total bed count', placeholder: '50', kind: 'number' },
      { key: 'icuBeds', label: 'ICU beds', placeholder: '10', kind: 'number' },
      { key: 'emergencyPhone', label: 'Emergency desk phone', placeholder: '02652345678' },
      { key: 'specialties', label: 'Key departments', placeholder: 'Cardiology, Ortho, Maternity', kind: 'multiline' },
    ],
    servicesTitle: 'Surgery packages',
    services: [service('Normal delivery package', 35000), service('Cataract surgery (unilateral)', 18000), service('General ward bed / day', 2500)],
    staffTitle: 'Desk coordinators',
    staff: [],
    bookings: [],
  },
  mediclaim: {
    id: 'mediclaim',
    sowModule: 'Module 14',
    title: 'Mediclaim and insurance',
    shortTitle: 'Mediclaim',
    blurb: 'Licensed broker quotes, renewals & cashless desk',
    image: 'shield',
    release: 2,
    engine: 'Request and quote',
    autoCheckNote: 'IRDAI licence strictly required before offering policy quotes.',
    complianceNote: 'Insurance revenue is permitted only via IRDAI-registered broker/corporate agent.',
    docs: [...identity, licence('irdai', 'IRDAI broker / corporate agent licence')],
    verification: {
      authority: 'IRDAI (Insurance Regulatory and Development Authority)',
      fields: [
        { key: 'irdaiLicenceNo', label: 'IRDAI broker or agent licence no.', placeholder: 'IRDAI/DB 812/2023', required: true },
        { key: 'irdaiCategory', label: 'Licence category (Direct / Corporate)', placeholder: 'Direct Broker (Life & General)', required: true },
        { key: 'principalOfficer', label: 'Principal officer name', placeholder: 'S. Kulkarni', required: true },
      ],
      checks: [
        'Active IRDAI licence matched on registry',
        'Only registered entities may earn insurance fees',
        'Policy comparison quotes clearly state exclusions',
      ],
    },
    modeOptions: ['New policy quote', 'Renewal', 'Portability', 'Cashless claim help'],
    setupFields: [
      { key: 'irdaiNo', label: 'IRDAI licence number', required: true },
      { key: 'insurers', label: 'Empanelled insurers', placeholder: 'Star, HDFC Ergo, Niva Bupa', kind: 'multiline' },
      { key: 'sla', label: 'Quote turnaround time', placeholder: '2 hours' },
    ],
    servicesTitle: 'Desk services',
    services: [service('Policy comparison quote', 0), service('Cashless claim assistance', 0)],
    staffTitle: 'Claim advisors',
    staff: [],
    bookings: [],
  },
  equipment: {
    id: 'equipment',
    sowModule: 'Module 15',
    title: 'Equipment and resale',
    shortTitle: 'Equipment',
    blurb: 'Beds, wheelchairs, BiPAP, Home ICU buy/rent/resell',
    image: 'bandage',
    release: 2,
    engine: 'Rental, deposit and refill',
    autoCheckNote: 'GSTIN and warranty/sanitisation policy verified.',
    docs: [...identity, licence('equipment_gst', 'Equipment GST certificate'), { id: 'sanitise', title: 'Sanitisation & maintenance SOP' }],
    verification: {
      authority: 'GST, Legal Metrology and CDSCO (for regulated devices)',
      fields: [
        { key: 'equipGstin', label: 'Business GSTIN', placeholder: '24AABCU9603R1ZM', required: true },
        { key: 'deviceClass', label: 'Device class / warranty scope', placeholder: 'Class A/B, 24h swap warranty', required: true },
        { key: 'sanitiseSopRef', label: 'Sanitisation protocol reference', placeholder: 'SOP-EQ-2026' },
      ],
      checks: [
        'GSTIN and business address verified',
        'Refurbished and rental items sanitised before delivery',
        'Security deposit and damage terms disclosed upfront',
      ],
    },
    modeOptions: ['Sale (new)', 'Rental', 'Refurbished resale', 'Buy-back quotes', 'Home ICU setup'],
    setupFields: [
      { key: 'catalogNotes', label: 'Equipment categories stocked', placeholder: 'ICU beds, wheelchairs, BiPAP, monitors', kind: 'multiline', required: true },
      { key: 'depositPct', label: 'Security deposit / item (₹)', placeholder: '5000', kind: 'number' },
      { key: 'deliveryFee', label: 'Installation & delivery fee (₹)', placeholder: '500', kind: 'number' },
      { key: 'warranty', label: 'Service/warranty policy', placeholder: 'Free swap within 24h on fault' },
    ],
    servicesTitle: 'Equipment catalogue',
    services: [service('Hospital bed rental / mo', 2500), service('Wheelchair purchase', 6500), service('BiPAP rental / mo', 4500)],
    staffTitle: 'Installers & riders',
    staff: [],
    bookings: [],
  },
  hearse: {
    id: 'hearse',
    sowModule: 'Module 17',
    title: 'Hearse van (Shavvahini)',
    shortTitle: 'Hearse van',
    blurb: 'Separate dignified transport & freezer-box service',
    image: 'clipboard',
    release: 2,
    engine: 'Trip dispatch',
    autoCheckNote: 'Vehicle RC, permit and insurance checked independently of ambulance.',
    complianceNote: 'Always listed separately from ambulance and government 108/112. No ads shown.',
    docs: [...identity, licence('hearse_rc', 'Hearse vehicle RC'), licence('hearse_insurance', 'Hearse vehicle insurance'), licence('hearse_permit', 'RTO hearse permit'), licence('hearse_dl', 'Hearse driver licence')],
    verification: {
      authority: 'Municipal Health Department and RTO',
      fields: [
        { key: 'hearseRcNo', label: 'Hearse van RC number', placeholder: 'GJ-06-HV-3310', required: true },
        { key: 'hearsePermitNo', label: 'RTO or municipal transport permit', placeholder: 'VMC-HV-2026-09', required: true },
        { key: 'freezerBoxSerial', label: 'Freezer box serial (if offered)', placeholder: 'FB-2025-88' },
      ],
      checks: [
        'Verified separately from ambulance fleet',
        'Transparent distance and freezer rates confirmed',
        'Zero promotional ads permitted on this service',
      ],
    },
    modeOptions: ['Hearse van', 'Freezer box', 'Outstation transport', '24x7 dispatch'],
    setupFields: [
      { key: 'vehicleCount', label: 'Number of hearse vans', placeholder: '1', kind: 'number', required: true },
      { key: 'dispatchPhone', label: '24x7 contact phone', placeholder: '9825001122', required: true },
      { key: 'baseCharge', label: 'Base charge (₹)', placeholder: '1500', kind: 'number' },
      { key: 'perKm', label: 'Rate per km (₹)', placeholder: '30', kind: 'number' },
      { key: 'freezerFee', label: 'Freezer box / day (₹)', placeholder: '1800', kind: 'number' },
    ],
    servicesTitle: 'Rate card',
    services: [service('Base hearse van trip', 1500), service('Per kilometre', 30), service('Dead body freezer box / day', 1800)],
    staffTitle: 'Drivers',
    staff: [],
    bookings: [],
  },
  therapies: {
    id: 'therapies',
    sowModule: 'Module 18',
    title: 'Therapies, wellness and gym',
    shortTitle: 'Therapies',
    blurb: 'Ayurveda, dental, eye, dialysis, optician, gym passes',
    image: 'heart',
    release: 2,
    engine: 'Shift and package',
    autoCheckNote: 'Degree/trade registration verified per sub-category.',
    docs: [...identity, { id: 'qual', title: 'Practitioner / centre certification' }],
    verification: {
      authority: 'NCISM / State AYUSH / DCI / Trade Registration',
      fields: [
        { key: 'practitionerRegNo', label: 'Practitioner or centre reg. no.', placeholder: 'GAU-11820', required: true },
        { key: 'subCategoryBody', label: 'Issuing council or body', placeholder: 'NCISM, DCI, or Local Trade Act', required: true },
        { key: 'safetyCertNo', label: 'Facility safety / hygiene ref.', placeholder: 'HYG-2026-41' },
      ],
      checks: [
        'Sub-category qualification matched to listed sessions',
        'No unverified medical cure claims allowed',
        'Pass validity and cancellation policy disclosed',
      ],
    },
    modeOptions: ['Ayurveda', 'Homeopathy', 'Dialysis', 'Opticians', 'Orthotics / Hearing', 'Sleep test', 'Gym & wellness'],
    setupFields: [
      { key: 'subType', label: 'Therapy or centre type', placeholder: 'Ayurveda / Wellness / Gym', required: true },
      { key: 'timings', label: 'Operating hours', placeholder: '7:00 am – 9:00 pm' },
      { key: 'sessionFee', label: 'Single session / day pass (₹)', placeholder: '400', kind: 'number' },
      { key: 'monthlyPass', label: 'Monthly pass / package (₹)', placeholder: '2500', kind: 'number' },
    ],
    servicesTitle: 'Sessions and passes',
    services: [service('Single session', 400), service('Monthly wellness pass', 2500)],
    staffTitle: 'Practitioners & trainers',
    staff: [],
    bookings: [],
  },
  other: {
    id: 'other',
    sowModule: 'Module 19',
    title: 'Other healthcare service',
    shortTitle: 'Other',
    blurb: 'Custom allied health & support services',
    image: 'helpdesk',
    release: 2,
    engine: 'Directory',
    autoCheckNote: 'Reviewed manually by the Happy Health 24 onboarding team.',
    docs: [...identity, { id: 'other_lic', title: 'Relevant licence or business proof' }],
    verification: {
      authority: 'Happy Health 24 Manual Compliance Review',
      fields: [
        { key: 'businessRegRef', label: 'Shop Act, Udyam, or licence no.', placeholder: 'UDYAM-GJ-24-0012345', required: true },
        { key: 'issuingAuthority', label: 'Issuing department or body', placeholder: 'District Industries Centre', required: true },
        { key: 'indemnityRef', label: 'Insurance or safety proof (optional)', placeholder: 'Policy or SOP reference' },
      ],
      checks: [
        'Scope of service reviewed for healthcare compliance',
        'Government or business registration proof verified',
        'Pricing format approved before public listing',
      ],
    },
    modeOptions: ['Fixed price', 'Quote based', 'Hourly', 'Home visit', 'At centre'],
    setupFields: [
      { key: 'serviceName', label: 'Service name', placeholder: 'Medical waste pickup / Nutritionist', required: true },
      { key: 'description', label: 'Service description', placeholder: 'Explain what you offer and service area', kind: 'multiline', required: true },
      { key: 'hours', label: 'Operating hours', placeholder: '9:00 am – 6:00 pm' },
      { key: 'startingPrice', label: 'Starting price (₹)', placeholder: '500', kind: 'number' },
    ],
    servicesTitle: 'Offerings and prices',
    services: [service('Standard service', 500)],
    staffTitle: 'Staff members',
    staff: [],
    bookings: [],
  },
};

export const CATEGORY_IDS = Object.keys(categories) as CategoryId[];
export const RELEASE_1_CATEGORIES = CATEGORY_IDS.filter(id => categories[id].release === 1);
export const RELEASE_2_CATEGORIES = CATEGORY_IDS.filter(id => categories[id].release === 2);
