import type { PhotoName, ServiceImageName } from '@shared/images';
import type { BillLine } from '../store/demo';

/**
 * User SOW modules 11 to 14, 18, 20 and 21. They share one booking flow, described here as data:
 * find a provider, choose, say who it is for, pay, follow it with codes, get the papers.
 * The admin panel will edit the same shape, so a new service needs no new app version.
 * Every provider, number and price is a sample.
 */
export type Offer = {
  id: string;
  title: string;
  text?: string;
  price: number;
  /** Rent for a day, a week and a month. */
  rent?: readonly [number, number, number];
  deposit?: number;
  /** Needs a doctor's prescription, whatever the service says. */
  rx?: boolean;
  /** Number of visits in a package. Each one has its own start and end code. */
  sessions?: number;
};
export type OfferGroup = { title: string; many?: boolean; optional?: boolean; offers: Offer[] };
export type Category = {
  id: string;
  title: string;
  text?: string;
  image: ServiceImageName;
  groups: OfferGroup[];
  checklist?: string[];
  rent?: boolean;
  buy?: boolean;
  ways?: string[];
};
export type Way = { id: string; title: string; text?: string; place: 'center' | 'home' | 'call' };
export type AskField = { id: string; label: string; options?: string[]; hint?: string; number?: boolean };
export type Provider = {
  id: string;
  name: string;
  person?: string;
  photo?: PhotoName;
  regs: [string, string][];
  facts: [string, string][];
  rating: string;
  reviews: number;
  km: number;
  phone: string;
  address: string;
  /** Categories this provider offers. Empty means all. */
  only?: string[];
};
export type Service = {
  id: string;
  module: number;
  title: string;
  line: string;
  image: ServiceImageName;
  /** Legal or safety text that always stays on the page. */
  notice?: string;
  categories: Category[];
  ways: Way[];
  when: 'slot' | 'window' | 'start';
  rx: 'must' | 'may' | 'no';
  patientPhoto?: boolean;
  ask?: AskField[];
  repeat?: string[];
  /** 25% now and the rest on delivery. Admin switches this on for costly orders. */
  token?: boolean;
  fixed?: BillLine[];
  gst?: number;
  consent: string[];
  steps: string[];
  /** Names of the codes. The first is used at `codeAt`, the second to finish. */
  codes: [string, string?];
  codeAt: number;
  staff?: { title: string; papers: [string, string][] };
  report?: string;
  providers: Provider[];
};

const AREAS = ['VIP ROAD, KARELIBAUG', 'RACE COURSE ROAD', 'ALKAPURI', 'WAGHODIA ROAD', 'FATEHGUNJ'];
let serial = 0;
type Draft = Pick<Provider, 'name' | 'regs'> & Partial<Provider>;
const providers = (list: Draft[]): Provider[] =>
  list
    .map((p, i) => {
      serial += 1;
      return {
        id: `p${serial}`,
        facts: [],
        rating: (4.3 + ((serial * 3) % 6) / 10).toFixed(1),
        reviews: 30 + ((serial * 37) % 210),
        km: Number((0.9 + i * 1.3 + (serial % 5) / 10).toFixed(1)),
        phone: `+91 00000 01${String(serial).padStart(3, '0')}`,
        address: `${10 + serial}, ${AREAS[serial % AREAS.length]}, VADODARA 390018`,
        ...p,
      };
    })
    .sort((a, b) => a.km - b.km);
const CENTER: Way = { id: 'center', title: 'At the centre', place: 'center' };
const HOME: Way = { id: 'home', title: 'At home', place: 'home' };
const DELIVER: Way = { id: 'deliver', title: 'Home delivery', text: 'With live tracking', place: 'home' };
const PICKUP: Way = { id: 'pickup', title: 'Collect from store', text: 'No delivery charge', place: 'center' };
const PORTER: Way = { id: 'porter', title: 'Book a mini-truck', text: 'Porter or another carrier', place: 'home' };
const INTERMEDIARY =
  'Globalize Healthcare Private Limited is only a technology platform. Registration, calibration, clinical safety and care are the sole responsibility of the provider.';
const BUY_STEPS = ['Order placed', 'Accepted by the supplier', 'On the way', 'Handed over'];
const POLICE: [string, string][] = [
  ['Police verification', 'Valid until 11 Sep 2027'],
  ['Council registration', 'SAMPLE-000218'],
];

// ---------------------------------------------------------------- oxygen sizing (Module 12)

export const cylinders = [
  { id: 'small', title: 'Small, B-type', litres: 1500, text: 'About 1,500 litres. Home backup and travel' },
  { id: 'medium', title: 'Medium, C-type', litres: 4500, text: 'About 3,000 to 4,500 litres. Longer home care' },
  { id: 'jumbo', title: 'Jumbo, D-type', litres: 7000, text: 'About 7,000 litres. High flow at home' },
];
/** Litres a day, how long each size lasts, and how many are used in a day. A guide only: the supplier confirms. */
export function oxygenNeed(litresPerMinute: number, hoursPerDay: number) {
  const perDay = Math.round(litresPerMinute * 60 * hoursPerDay);
  return {
    perDay,
    sizes: cylinders.map(c => ({
      ...c,
      hours: Math.round((c.litres / (litresPerMinute * 60)) * 10) / 10,
      perDayCount: Math.ceil((perDay / c.litres) * 10) / 10,
    })),
  };
}
const oxygenGear: Offer[] = [
  { id: 'con5', title: 'Concentrator, 5 LPM', price: 32000, rent: [250, 1200, 3500], deposit: 5000 },
  { id: 'con10', title: 'Concentrator, 10 LPM', price: 58000, rent: [450, 2200, 6500], deposit: 9000 },
];
const tanks: Offer[] = [
  { id: 'small', title: 'Small cylinder, B-type', text: 'About 1,500 litres', price: 6500, rent: [80, 400, 1100], deposit: 3000 },
  {
    id: 'medium',
    title: 'Medium cylinder, C-type',
    text: 'About 3,000 to 4,500 litres',
    price: 9800,
    rent: [120, 600, 1700],
    deposit: 5000,
  },
  { id: 'jumbo', title: 'Jumbo cylinder, D-type', text: 'About 7,000 litres', price: 14500, rent: [160, 800, 2300], deposit: 8000 },
];

const equipment: Offer[] = [
  {
    id: 'bed',
    title: 'HOSPITAL BED, FOWLER',
    text: 'Two functions, side rails, wheels',
    price: 18500,
    rent: [120, 700, 2200],
    deposit: 5000,
  },
  { id: 'icubed', title: 'ICU BED, MOTORISED', text: 'Five functions, remote', price: 78000, rent: [400, 2400, 8500], deposit: 15000 },
  { id: 'mattress', title: 'AIR MATTRESS', text: 'Anti-bedsore, with pump', price: 4200, rent: [40, 220, 700], deposit: 1500 },
  { id: 'wheelchair', title: 'WHEELCHAIR', text: 'Folding, 100 kg', price: 6800, rent: [50, 280, 800], deposit: 2000 },
  { id: 'walker', title: 'WALKER', text: 'Folding, adjustable height', price: 1400, rent: [15, 80, 250], deposit: 500 },
  { id: 'suction', title: 'SUCTION MACHINE', text: 'Portable', price: 7200, rent: [80, 420, 1300], deposit: 2500 },
  { id: 'nebulizer', title: 'NEBULIZER', text: 'Compressor type', price: 1900, rent: [20, 110, 350], deposit: 700 },
  { id: 'bipap', title: 'BIPAP / CPAP', text: 'With humidifier and mask', price: 48000, rent: [300, 1800, 6000], deposit: 10000 },
  { id: 'monitor', title: 'PATIENT MONITOR', text: 'Five parameters', price: 36000, rent: [250, 1500, 5000], deposit: 8000 },
  { id: 'locker', title: 'BEDSIDE LOCKER', text: 'Steel', price: 3600, rent: [20, 110, 350], deposit: 1000 },
  { id: 'commode', title: 'COMMODE CHAIR', text: 'With pan, folding', price: 3200, rent: [25, 140, 420], deposit: 900 },
];

const session = (price: number): OfferGroup[] => [
  {
    title: 'Choose a package',
    offers: [
      { id: 'assess', title: 'First assessment', price, sessions: 1 },
      { id: 'one', title: 'One session', price: price + 100, sessions: 1 },
      { id: 'p7', title: '7-day package', text: '7 sessions', price: (price + 100) * 6, sessions: 7 },
      { id: 'p15', title: '15-day package', text: '15 sessions', price: (price + 100) * 12, sessions: 15 },
      { id: 'p30', title: '30-day package', text: '30 sessions', price: (price + 100) * 23, sessions: 30 },
    ],
  },
];
const therapy = (price: number): OfferGroup[] => [
  {
    title: 'Choose the length',
    offers: [
      { id: 't15', title: '15 minutes', text: 'Video or audio', price: Math.round(price * 0.5) },
      { id: 't60', title: '60 minutes', price },
      { id: 't90', title: '90 minutes', price: Math.round(price * 1.4) },
      { id: 't120', title: '120 minutes', price: Math.round(price * 1.8) },
    ],
  },
];
const shifts = (hour: number): OfferGroup[] => [
  {
    title: 'How long do you need them?',
    offers: [
      { id: 'visit', title: 'One visit', text: 'For a single procedure', price: hour * 3 },
      { id: 'h2', title: '2 hours', price: hour * 2 },
      { id: 'h4', title: '4 hours', price: hour * 4 },
      { id: 'h6', title: '6 hours', price: hour * 6 },
      { id: 'h8', title: '8 hours', price: hour * 8 },
      { id: 'd12', title: '12 hours, day', price: hour * 9 },
      { id: 'n12', title: '12 hours, night', price: hour * 10 },
      { id: 'live', title: '24 hours, live-in', price: hour * 15 },
      { id: 'week', title: 'One week, 12 hours a day', price: hour * 58, sessions: 7 },
      { id: 'month', title: 'One month, 12 hours a day', price: hour * 235, sessions: 30 },
    ],
  },
];
const one = (title: string, offers: Offer[]): OfferGroup => ({ title, offers });

export const services: Service[] = [
  // -------------------------------------------------------------- Module 11
  {
    id: 'ivf',
    module: 11,
    title: 'IVF and fertility',
    line: 'Registered ART clinics',
    image: 'babybottle',
    notice:
      'Under Section 21(g) of the ART (Regulation) Act, 2021, treatment is for women aged 21 to 50 and men aged 21 to 55; courts have allowed some cases where one partner meets the age rule. Sex selection is banned under the PCPNDT Act. Commercial surrogacy is banned. No clinic here may promise a success rate.',
    categories: [
      {
        id: 'fertility',
        title: 'Fertility care',
        image: 'babybottle',
        groups: [
          one('Choose a service', [
            { id: 'consult', title: 'First fertility consultation', text: 'History, reports and plan', price: 800 },
            { id: 'counsel', title: 'Pre-IVF counselling', text: 'Required before treatment', price: 600 },
            { id: 'follicle', title: 'Follicular monitoring', text: 'Ultrasound during the cycle', price: 900 },
            { id: 'iui', title: 'IUI', text: 'Sperm placed in the womb', price: 8000 },
            { id: 'ivf', title: 'IVF', text: 'Eggs fertilised in the laboratory', price: 110000 },
            { id: 'icsi', title: 'ICSI', text: 'One sperm placed in one egg', price: 135000 },
            { id: 'freeze', title: 'Freezing eggs, sperm or embryos', text: 'First year of storage', price: 35000 },
          ]),
        ],
      },
    ],
    ways: [CENTER],
    when: 'slot',
    rx: 'may',
    consent: ['I have read the ART Act notice above', 'I agree to the clinic’s cancellation terms'],
    steps: ['Request sent', 'Accepted by the clinic', 'Checked in', 'Visit finished'],
    codes: ['Check-in code'],
    codeAt: 2,
    report: 'Fertility visit summary',
    providers: providers([
      {
        name: 'BLOOM FERTILITY CENTRE',
        person: 'DR. HEENA CHOKSI',
        photo: 'priya',
        regs: [
          ['ART registry', 'SAMPLE-ART-0001'],
          ['Doctor’s council number', 'G-00901'],
        ],
        facts: [
          ['Qualification', 'MD OB-GYN, Fellowship in Reproductive Medicine'],
          ['Experience', '17 years'],
        ],
      },
      {
        name: 'NAVJIVAN IVF CLINIC',
        person: 'DR. AMIT PAREKH',
        photo: 'rohan',
        regs: [
          ['ART registry', 'SAMPLE-ART-0002'],
          ['Doctor’s council number', 'G-00902'],
        ],
        facts: [
          ['Qualification', 'MS OB-GYN, Diploma in ART'],
          ['Experience', '12 years'],
        ],
      },
    ]),
  },
  // -------------------------------------------------------------- Module 12
  {
    id: 'oxygen',
    module: 12,
    title: 'Medical oxygen',
    line: 'Buy, rent and refill',
    image: 'monitor',
    notice:
      'Fire safety: keep cylinders upright and away from flames, gas stoves, oil and cigarettes. Open the valve slowly. Only people trained by the supplier may change a regulator. Follow PESO rules.',
    categories: [
      {
        id: 'rent',
        title: 'Rent and refill',
        text: 'Rent, refill and deposit are billed separately',
        image: 'monitor',
        rent: true,
        groups: [
          one('Cylinder or machine', [...tanks, ...oxygenGear]),
          {
            title: 'Refill',
            optional: true,
            offers: [
              { id: 'r-small', title: 'Refill, small', price: 350 },
              { id: 'r-medium', title: 'Refill, medium', price: 600 },
              { id: 'r-jumbo', title: 'Refill, jumbo', price: 950 },
            ],
          },
        ],
      },
      {
        id: 'buy',
        title: 'Buy',
        text: 'New, with the supplier’s GST invoice',
        image: 'package',
        buy: true,
        groups: [
          { title: 'Cylinders and machines', many: true, offers: [...tanks, ...oxygenGear] },
          {
            title: 'Accessories',
            many: true,
            optional: true,
            offers: [
              { id: 'regulator', title: 'Regulator with flowmeter, 0 to 15 LPM', price: 1600 },
              { id: 'humid', title: 'Humidifier bottle', price: 250 },
              { id: 'cannula', title: 'Nasal cannula', price: 90 },
              { id: 'mask', title: 'Non-rebreather mask', price: 220 },
              { id: 'key', title: 'Cylinder key', price: 150 },
              { id: 'trolley', title: 'Cylinder trolley', price: 1900 },
            ],
          },
        ],
      },
    ],
    ways: [DELIVER, PICKUP],
    when: 'start',
    rx: 'must',
    ask: [
      { id: 'flow', label: 'Prescribed flow, litres per minute', number: true },
      { id: 'hours', label: 'Hours a day', number: true },
    ],
    repeat: ['Once', 'Every day', 'Every second day', 'Every week'],
    token: true,
    consent: ['I will follow the fire safety rules above'],
    steps: BUY_STEPS,
    codes: ['Delivery code', 'Return code'],
    codeAt: 3,
    providers: providers([
      {
        name: 'GUJARAT MEDICAL GASES',
        regs: [
          ['PESO licence', 'SAMPLE-PESO-0001'],
          ['IS 7285 hydro test', 'Valid until Mar 2028'],
          ['Drug licence', 'SAMPLE-DL-0001'],
        ],
        facts: [['Open', '24 hours']],
      },
      {
        name: 'PRANVAYU OXYGEN SUPPLY',
        regs: [
          ['PESO licence', 'SAMPLE-PESO-0002'],
          ['IS 7285 hydro test', 'Valid until Nov 2027'],
          ['Drug licence', 'SAMPLE-DL-0002'],
        ],
        facts: [['Open', '24 hours']],
      },
    ]),
  },
  // -------------------------------------------------------------- Module 13
  {
    id: 'nursing',
    module: 13,
    title: 'Nurse and caretaker',
    line: 'Care at home',
    image: 'homevisit',
    notice: 'Caretakers are not nurses. They must never give injections, IV fluids or dressings, or touch catheters and tubes.',
    categories: [
      {
        id: 'nurse',
        title: 'Professional nurse',
        text: 'GNM, B.Sc. or ANM nurse for medical care',
        image: 'syringe',
        groups: shifts(220),
        checklist: [
          'Wound dressing and stitch care',
          'Injections',
          'IV fluids and cannula care',
          'Ryles tube feeding',
          'Catheter care',
          'Checking BP, sugar, oxygen and temperature',
          'After-surgery or ICU care, nebulization',
        ],
      },
      {
        id: 'caretaker',
        title: 'Caretaker',
        text: 'Daily living and company, no medical work',
        image: 'homevisit',
        groups: shifts(120),
        checklist: [
          'Company and supervision',
          'Going along to hospital',
          'Walking and wheelchair transfer',
          'Bathing and personal hygiene',
          'Feeding and medicine reminders',
        ],
      },
    ],
    ways: [HOME],
    when: 'start',
    rx: 'may',
    patientPhoto: true,
    ask: [{ id: 'mobility', label: 'How does the patient move?', options: ['Walks alone', 'Needs support', 'Wheelchair', 'Stays in bed'] }],
    consent: ['I have read what a caretaker may not do'],
    steps: ['Request sent', 'Staff assigned', 'On the way', 'Shift started', 'Shift finished'],
    codes: ['Shift start code', 'Shift end code'],
    codeAt: 3,
    staff: { title: 'Your nurse or caretaker', papers: POLICE },
    report: 'Care notes',
    providers: providers([
      {
        name: 'SAHARA HOME HEALTHCARE',
        regs: [
          ['Agency registration', 'SAMPLE-HHA-0001'],
          ['Police verification', 'All staff'],
        ],
        facts: [['Type', 'Agency, nurses and caretakers']],
      },
      {
        name: 'SUNITA SOLANKI',
        photo: 'woman',
        regs: [
          ['Nursing council', 'SAMPLE-GNC-0114'],
          ['Police verification', 'Verified'],
        ],
        facts: [
          ['Type', 'Independent nurse, GNM'],
          ['Experience', '9 years'],
        ],
        only: ['nurse'],
      },
      {
        name: 'RAMESH VAGHELA',
        photo: 'ramesh',
        regs: [['Police verification', 'Verified']],
        facts: [
          ['Type', 'Independent caretaker'],
          ['Experience', '6 years'],
        ],
        only: ['caretaker'],
      },
    ]),
  },
  // -------------------------------------------------------------- Module 14
  {
    id: 'rehab',
    module: 14,
    title: 'Rehab care',
    line: 'At a centre or at home',
    image: 'bone',
    categories: (
      [
        ['neuro', 'Brain and nerves', 'Stroke, paralysis, Parkinson’s', 'brain', 700],
        ['ortho', 'After bone or joint surgery', 'Knee, hip, spine, ACL', 'bone', 600],
        ['cardio', 'Heart and lungs', 'After heart surgery, COPD, ICU', 'heart', 750],
        ['speech', 'Speech and swallowing', 'Speech and hearing therapy', 'helpdesk', 600],
        ['occupational', 'Occupational therapy', 'Daily skills, autism, ADHD', 'clipboard', 650],
        ['child', 'Children', 'Cerebral palsy, late development', 'babybottle', 650],
        ['senior', 'Old age and de-addiction', 'Supervised recovery at a centre', 'homevisit', 800],
        ['prosthetic', 'Artificial limbs and aids', 'Prosthetics, orthotics, mobility', 'bandage', 700],
      ] as const
    ).map(([id, title, text, image, price]) => ({
      id,
      title,
      text,
      image,
      groups: [
        {
          title: 'Choose a package',
          offers: [...session(price)[0]!.offers, { id: 'bed', title: 'Stay at the centre', text: 'Bed for one day', price: price * 4 }],
        },
      ],
    })),
    ways: [CENTER, HOME],
    when: 'slot',
    rx: 'must',
    patientPhoto: true,
    ask: [{ id: 'mobility', label: 'How does the patient move?', options: ['Walks alone', 'Needs support', 'Wheelchair', 'Stays in bed'] }],
    consent: ['I agree to share the patient’s papers with this provider'],
    steps: ['Request sent', 'Therapist assigned', 'Session started', 'Sessions finished'],
    codes: ['Session start code', 'Session end code'],
    codeAt: 2,
    staff: {
      title: 'Your therapist',
      papers: [
        ['Police verification', 'Valid until 11 Sep 2027'],
        ['RCI / State council', 'SAMPLE-RCI-0077'],
      ],
    },
    report: 'Progress report and exercise chart',
    providers: providers([
      {
        name: 'PUNARVASAN REHAB CENTRE',
        regs: [
          ['Clinical establishment', 'SAMPLE-CEA-0012'],
          ['RCI', 'SAMPLE-RCI-0070'],
        ],
        facts: [
          ['Team', 'MPT, BOT, MASLP, MD PMR'],
          ['Experience', '14 years'],
        ],
      },
      {
        name: 'NEHA TRIVEDI',
        photo: 'kavya',
        regs: [
          ['RCI', 'SAMPLE-RCI-0077'],
          ['Police verification', 'Verified'],
        ],
        facts: [
          ['Qualification', 'MPT Neuro'],
          ['Experience', '8 years'],
        ],
      },
    ]),
  },
  // -------------------------------------------------------------- Module 18 (buy and rent; resale has its own pages)
  {
    id: 'equipment',
    module: 18,
    title: 'Medical equipment',
    line: 'Buy, rent or resell',
    image: 'package',
    categories: [
      {
        id: 'buy',
        title: 'Buy new',
        text: 'From verified suppliers',
        image: 'package',
        buy: true,
        groups: [{ title: 'Choose equipment', many: true, offers: equipment }],
      },
      {
        id: 'rent',
        title: 'Rent',
        text: 'Rent and refundable deposit shown separately',
        image: 'monitor',
        rent: true,
        groups: [{ title: 'Choose equipment', many: true, offers: equipment }],
      },
    ],
    ways: [DELIVER, PORTER, PICKUP],
    when: 'start',
    rx: 'no',
    token: true,
    consent: ['I will check that the equipment suits the patient before use'],
    steps: BUY_STEPS,
    codes: ['Handover code', 'Return code'],
    codeAt: 3,
    providers: providers([
      {
        name: 'AROGYA SURGICAL AND HOSPITAL SUPPLY',
        regs: [
          ['Form MD-42', 'SAMPLE-MD42-0001'],
          ['Drug licence', 'SAMPLE-DL-0031'],
        ],
        facts: [
          ['Open', '10:00 am to 8:00 pm'],
          ['Shop nameboard photo', 'Added by the supplier'],
        ],
      },
      {
        name: 'VADODARA MEDICAL EQUIPMENT',
        regs: [
          ['Form MD-42', 'SAMPLE-MD42-0002'],
          ['Drug licence', 'SAMPLE-DL-0032'],
        ],
        facts: [
          ['Open', '10:00 am to 8:00 pm'],
          ['Shop nameboard photo', 'Added by the supplier'],
        ],
      },
    ]),
  },
  // -------------------------------------------------------------- Module 20
  {
    id: 'therapy',
    module: 20,
    title: 'Therapies',
    line: 'Allied and holistic care',
    image: 'cream',
    notice: 'These therapies support health. They do not replace medical treatment by a doctor.',
    categories: (
      [
        ['acupressure', 'Acupressure', 'cream', 500],
        ['acupuncture', 'Acupuncture', 'syringe', 800],
        ['massage', 'Therapeutic massage', 'cream', 900],
        ['hypno', 'Hypnotherapy', 'brain', 1200],
        ['diet', 'Dietitian', 'clipboard', 600],
        ['reiki', 'Reiki and energy healing', 'shield', 700],
        ['pain', 'Pain management', 'bandage', 900],
        ['speech', 'Speech and swallowing', 'helpdesk', 700],
        ['ot', 'Occupational therapy', 'homevisit', 700],
        ['yoga', 'Yoga, naturopathy and more', 'shield', 500],
      ] as const
    ).map(([id, title, image, price]) => ({
      id,
      title,
      image,
      groups: therapy(price),
      ways: ['acupressure', 'acupuncture', 'massage', 'ot'].includes(id) ? ['center', 'home'] : undefined,
    })),
    ways: [
      CENTER,
      { ...HOME, text: '60, 90 or 120 minutes' },
      { id: 'video', title: 'Video', place: 'call' },
      { id: 'audio', title: 'Audio', place: 'call' },
    ],
    when: 'slot',
    rx: 'may',
    consent: ['I understand this does not replace a doctor'],
    steps: ['Request sent', 'Accepted', 'Session started', 'Session finished'],
    codes: ['Session start code', 'Session end code'],
    codeAt: 2,
    report: 'Advice plan',
    providers: providers([
      { name: 'SANTULAN THERAPY CENTRE', regs: [['NCAHP / State council', 'SAMPLE-NCA-0021']], facts: [['Experience', '11 years']] },
      {
        name: 'KAVITA DESAI',
        photo: 'woman',
        regs: [['RCI register (CRR)', 'SAMPLE-CRR-0088']],
        facts: [
          ['Qualification', 'MASLP, RD'],
          ['Experience', '10 years'],
        ],
      },
    ]),
  },
  {
    id: 'gym',
    module: 20,
    title: 'Gym and fitness',
    line: 'Passes and memberships',
    image: 'heart',
    notice:
      'Fitness programmes do not replace medical care. Globalize Healthcare Private Limited has no liability for clinical or physical injury.',
    categories: [
      {
        id: 'pass',
        title: 'Membership',
        image: 'heart',
        groups: [
          one('Choose a pass', [
            { id: 'day', title: 'One day', price: 150 },
            { id: 'week', title: 'One week', price: 600 },
            { id: 'month', title: 'One month', price: 1500 },
            { id: 'quarter', title: 'Three months', price: 3900 },
            { id: 'half', title: 'Six months', price: 6900 },
            { id: 'year', title: 'One year', price: 11900 },
            { id: 'pt', title: 'Personal training', text: '12 sessions', price: 6000 },
            { id: 'class', title: 'Group class', text: 'One class', price: 250 },
          ]),
          one('Choose a batch', [
            { id: 'morning', title: '6:00 to 8:00 am', price: 0 },
            { id: 'midday', title: '11:00 am to 1:00 pm', price: 0 },
            { id: 'evening', title: '6:00 to 8:00 pm', price: 0 },
          ]),
        ],
      },
    ],
    ways: [CENTER],
    when: 'start',
    rx: 'no',
    consent: ['I am fit to exercise and accept the notice above'],
    steps: ['Pass bought', 'Checked in at reception', 'Membership finished'],
    codes: ['Check-in code'],
    codeAt: 1,
    providers: providers([
      {
        name: 'IRON TEMPLE GYM',
        regs: [['Trade licence', 'SAMPLE-TL-0401']],
        facts: [
          ['Open', '5:30 am to 10:30 pm'],
          ['Facilities', 'Cardio, weights, steam, parking'],
        ],
      },
      {
        name: 'FITLIFE STUDIO',
        regs: [['Trade licence', 'SAMPLE-TL-0402']],
        facts: [
          ['Open', '6:00 am to 9:00 pm'],
          ['Facilities', 'Yoga hall, group classes, changing rooms'],
        ],
      },
    ]),
  },
  // -------------------------------------------------------------- Module 21
  {
    id: 'optician',
    module: 21,
    title: 'Optician',
    line: 'Eye test, glasses and lenses',
    image: 'eye',
    notice: INTERMEDIARY,
    categories: [
      {
        id: 'test',
        title: 'Eye test',
        text: 'In store or at home',
        image: 'eye',
        ways: ['center', 'home'],
        groups: [
          one('Choose a test', [
            { id: 'basic', title: 'Vision test', price: 200 },
            { id: 'full', title: 'Full eye power and pressure test', price: 500 },
          ]),
        ],
      },
      {
        id: 'order',
        title: 'Order glasses or lenses',
        text: 'Prescription needed',
        image: 'package',
        buy: true,
        ways: ['deliver', 'pickup'],
        groups: [
          {
            title: 'Choose items',
            many: true,
            offers: [
              { id: 'frame', title: 'Frame with single-vision lenses', price: 1800, rx: true },
              { id: 'progressive', title: 'Frame with progressive lenses', price: 5200, rx: true },
              { id: 'contact', title: 'Contact lenses, monthly', price: 950, rx: true },
            ],
          },
        ],
      },
    ],
    ways: [CENTER, HOME, DELIVER, PICKUP],
    when: 'slot',
    rx: 'may',
    consent: ['The power in my prescription is correct'],
    steps: ['Booked', 'Accepted by the store', 'Ready or on the way', 'Finished'],
    codes: ['Handover code'],
    codeAt: 3,
    report: 'Vision prescription',
    providers: providers([
      { name: 'CLEAR SIGHT OPTICIANS', regs: [['Optometrist', 'B.OPTOM, SAMPLE-NCA-0311']], facts: [['Open', '10:00 am to 9:00 pm']] },
      { name: 'DRISHTI OPTICAL HOUSE', regs: [['Optometrist', 'B.OPTOM, SAMPLE-NCA-0312']], facts: [['Open', '10:30 am to 8:30 pm']] },
    ]),
  },
  {
    id: 'orthotics',
    module: 21,
    title: 'Limbs and braces',
    line: 'Orthotics and prosthetics consultation',
    image: 'bandage',
    notice: INTERMEDIARY,
    categories: [
      {
        id: 'consult',
        title: 'Consultation',
        image: 'bandage',
        groups: [
          one('Choose a visit', [
            { id: 'first', title: 'First consultation and measuring', price: 600 },
            { id: 'follow', title: 'Follow-up and adjustment', price: 350 },
          ]),
        ],
      },
    ],
    ways: [CENTER],
    when: 'slot',
    rx: 'may',
    consent: ['This booking is only for a consultation'],
    steps: ['Booked', 'Accepted', 'Checked in', 'Visit finished'],
    codes: ['Check-in code'],
    codeAt: 2,
    report: 'Consultation note',
    providers: providers([
      {
        name: 'ANUP RATHOD',
        photo: 'arjun',
        regs: [['RCI register (CRR)', 'SAMPLE-CRR-0410']],
        facts: [
          ['Qualification', 'M.P.O.'],
          ['Centre', 'CHALO LIMB AND BRACE CENTRE'],
          ['Experience', '13 years'],
        ],
      },
      {
        name: 'SAHAYAK PROSTHETIC CLINIC',
        regs: [['RCI register (CRR)', 'SAMPLE-CRR-0411']],
        facts: [
          ['Qualification', 'B.P.O.'],
          ['Experience', '7 years'],
        ],
      },
    ]),
  },
  {
    id: 'sleep',
    module: 21,
    title: 'Sleep study',
    line: 'Sleep apnea test',
    image: 'monitor',
    notice: INTERMEDIARY,
    categories: [
      {
        id: 'study',
        title: 'Sleep study',
        image: 'monitor',
        groups: [
          one('Choose a test', [
            { id: 'lab', title: 'Overnight test in the sleep lab', text: 'Polysomnography', price: 9500 },
            { id: 'hsat', title: 'Home sleep apnea test', text: 'Device set up at your home', price: 4500 },
          ]),
        ],
      },
    ],
    ways: [CENTER, HOME],
    when: 'slot',
    rx: 'must',
    consent: ['I will return the device after the home test'],
    steps: ['Booked', 'Accepted', 'Device set up', 'Device returned and report ready'],
    codes: ['Set-up code', 'Return code'],
    codeAt: 2,
    report: 'Sleep study report (AHI score)',
    providers: providers([
      {
        name: 'SHANT NIDRA SLEEP LAB',
        person: 'DR. PARTH BHAVSAR',
        regs: [['Clinical establishment', 'SAMPLE-CEA-0055']],
        facts: [['Specialist', 'MD Pulmonary, sleep medicine']],
      },
    ]),
  },
  {
    id: 'hearing',
    module: 21,
    title: 'Hearing aids',
    line: 'Hearing test and devices',
    image: 'helpdesk',
    notice: INTERMEDIARY,
    categories: [
      {
        id: 'test',
        title: 'Hearing test',
        text: 'Audiogram saved in your locker',
        image: 'helpdesk',
        ways: ['center', 'home'],
        groups: [
          one('Choose a test', [
            { id: 'audio', title: 'Audiometry', price: 700 },
            { id: 'mould', title: 'Ear-mould impression', price: 500 },
            { id: 'service', title: 'Hearing aid servicing', text: 'Pickup and drop', price: 400 },
          ]),
        ],
      },
      {
        id: 'aid',
        title: 'Buy a hearing aid',
        text: 'Audiogram needed',
        image: 'package',
        buy: true,
        ways: ['center', 'deliver'],
        groups: [
          one('Choose a type', [
            { id: 'bte', title: 'BTE, behind the ear', price: 14000, rx: true },
            { id: 'ric', title: 'RIC, receiver in canal', price: 28000, rx: true },
            { id: 'itc', title: 'ITC, in the canal', price: 24000, rx: true },
            { id: 'cic', title: 'CIC, completely in canal', price: 32000, rx: true },
            { id: 'iic', title: 'IIC, invisible', price: 45000, rx: true },
            { id: 'bt', title: 'Rechargeable with Bluetooth', price: 52000, rx: true },
          ]),
        ],
      },
    ],
    ways: [{ ...CENTER, text: 'Fitting at the clinic' }, HOME, DELIVER],
    when: 'slot',
    rx: 'may',
    consent: ['An audiologist must fit the device'],
    steps: ['Booked', 'Accepted', 'On the way or ready', 'Finished'],
    codes: ['Visit code'],
    codeAt: 3,
    report: 'Audiogram',
    providers: providers([
      {
        name: 'SHRAVAN HEARING CLINIC',
        person: 'JIGNA MEHTA',
        photo: 'kavya',
        regs: [['RCI register (CRR)', 'SAMPLE-CRR-0502']],
        facts: [['Qualification', 'M.A.S.L.P.']],
      },
    ]),
  },
  {
    id: 'dialysis',
    module: 21,
    title: 'Dialysis',
    line: 'Single or repeat sessions',
    image: 'drop',
    notice: INTERMEDIARY,
    categories: [
      {
        id: 'session',
        title: 'Dialysis session',
        image: 'drop',
        groups: [
          one('Choose a session', [
            { id: 'hd', title: 'Haemodialysis, 4 hours', price: 1800 },
            { id: 'iso', title: 'Haemodialysis, isolation machine', text: 'For hepatitis B, C or HIV', price: 2300 },
          ]),
          {
            title: 'Consumables',
            many: true,
            optional: true,
            offers: [
              { id: 'dialyzer', title: 'New dialyzer', price: 900 },
              { id: 'tubing', title: 'Tubing and needle set', price: 350 },
            ],
          },
        ],
      },
    ],
    ways: [CENTER],
    when: 'slot',
    rx: 'must',
    ask: [
      { id: 'age', label: 'Patient’s age', number: true },
      { id: 'reason', label: 'Reason for dialysis', options: ['Chronic kidney disease', 'Acute kidney injury'] },
      { id: 'serology', label: 'Infection test result', options: ['Negative', 'Hepatitis B', 'Hepatitis C', 'HIV'] },
    ],
    repeat: ['Once', 'Once a week', 'Twice a week', 'Three times a week', 'Every second day'],
    consent: ['My kidney doctor prescribed this number of sessions'],
    steps: ['Booked', 'Accepted', 'Checked in', 'Session finished'],
    codes: ['Check-in code'],
    codeAt: 2,
    report: 'Dialysis summary',
    providers: providers([
      {
        name: 'JEEVAN DIALYSIS CENTRE',
        person: 'DR. URVI SHETH',
        regs: [['Clinical establishment', 'SAMPLE-CEA-0061']],
        facts: [
          ['Nephrologist', 'DM Nephrology'],
          ['Stations', '12, with 2 isolation machines'],
        ],
      },
      {
        name: 'CITY HOSPITAL DIALYSIS UNIT',
        person: 'DR. NIKHIL RAVAL',
        regs: [['Clinical establishment', 'SAMPLE-CEA-0062']],
        facts: [
          ['Nephrologist', 'DM Nephrology'],
          ['Stations', '20, with 4 isolation machines'],
        ],
      },
    ]),
  },
  {
    id: 'homeicu',
    module: 21,
    title: 'Home ICU',
    line: 'Equipment and nurses at home',
    image: 'monitor',
    notice:
      'Only for stable patients whose doctor says they are fit for care at home. If the patient gets worse, or the ventilator or power fails, move them to the nearest hospital ICU at once. Use SOS, or call 108 or 112. ' +
      INTERMEDIARY,
    categories: [
      {
        id: 'setup',
        title: 'ICU at home',
        image: 'monitor',
        groups: [
          {
            title: 'Equipment, for one month',
            many: true,
            offers: [
              { id: 'bed', title: 'Motorised ICU bed', price: 8500 },
              { id: 'air', title: 'Air mattress and DVT pump', price: 2500 },
              { id: 'bipap', title: 'BiPAP or CPAP', price: 6000 },
              { id: 'vent', title: 'ICU ventilator', price: 32000 },
              { id: 'mon', title: 'Patient monitor', price: 5000 },
              { id: 'oxy', title: 'Oxygen concentrator and jumbo backup', price: 7500 },
              { id: 'pump', title: 'Syringe and infusion pumps', price: 4500 },
              { id: 'suction', title: 'Suction machine', price: 1500 },
              { id: 'ups', title: 'UPS power backup', price: 2000 },
            ],
          },
          one('ICU nursing, for one month', [
            { id: 'n8', title: '8-hour shift', price: 36000 },
            { id: 'n12', title: '12-hour shift', price: 48000 },
            { id: 'n24', title: '24 hours, nurses in rotation', price: 92000 },
          ]),
        ],
      },
    ],
    ways: [HOME],
    when: 'start',
    rx: 'must',
    patientPhoto: true,
    token: true,
    fixed: [
      ['Installation', 2500],
      ['Refundable deposit', 25000],
    ],
    gst: 0.18,
    consent: ['The treating doctor says the patient is stable and fit for home care', 'I have read the emergency notice above'],
    steps: ['Request sent', 'Team assigned', 'Installed', 'Nursing started', 'Equipment returned'],
    codes: ['Installation code', 'Equipment return code'],
    codeAt: 2,
    staff: { title: 'Your ICU nurse', papers: POLICE },
    report: 'Daily vitals chart',
    providers: providers([
      {
        name: 'CRITICARE AT HOME',
        regs: [
          ['Clinical establishment', 'SAMPLE-CEA-0071'],
          ['Nursing council', 'All nurses registered'],
        ],
        facts: [['Experience', '9 years']],
      },
    ]),
  },
];
export const serviceOf = (id: string) => services.find(s => s.id === id)!;
export const providerOf = (service: Service, id: string) => service.providers.find(p => p.id === id)!;

// ---------------------------------------------------------------- price of a booking

export const periods = ['Day', 'Week', 'Month'] as const;
export type Choice = { offers: string[]; period: number };
/** Every chosen offer in this category, in the order shown. */
export const chosen = (c: Category, choice: Choice) => c.groups.flatMap(g => g.offers).filter(o => choice.offers.includes(o.id));
export const DEPOSIT = 'Refundable deposit';
export function serviceBill(s: Service, c: Category, choice: Choice): BillLine[] {
  const list = chosen(c, choice);
  if (!list.length) {
    return [];
  }
  const lines: BillLine[] = list
    .map(
      o =>
        [
          c.rent && o.rent ? `${o.title}, 1 ${periods[choice.period]!.toLowerCase()}` : o.title,
          c.rent && o.rent ? o.rent[choice.period]! : o.price,
        ] as const,
    )
    .filter(([, n]) => n > 0);
  const deposit = c.rent ? list.reduce((n, o) => n + (o.deposit ?? 0), 0) : 0;
  const fixed = s.fixed ?? [];
  const taxed = [...lines, ...fixed.filter(([k]) => k !== DEPOSIT)].reduce((n, [, x]) => n + x, 0);
  return [
    ...lines,
    ...fixed,
    ...(deposit ? [[DEPOSIT, deposit] as const] : []),
    ...(s.gst ? [['GST, sample rate', Math.round(taxed * s.gst)] as const] : []),
  ];
}
/** Paid at booking when the person chooses the advance. Balance is paid at handover. */
export const TOKEN_SHARE = 0.25;
/** Groups that still need a choice. */
export const missingGroups = (c: Category, choice: Choice) =>
  c.groups.filter(g => !g.optional && !g.offers.some(o => choice.offers.includes(o.id)));
/** Tapping an offer: adds or removes it, or replaces the other one in its group. */
export function pickOffer(c: Category, choice: Choice, id: string): Choice {
  const g = c.groups.find(x => x.offers.some(o => o.id === id))!;
  const has = choice.offers.includes(id);
  if (has) {
    return { ...choice, offers: choice.offers.filter(x => x !== id) };
  }
  const keep = g.many ? choice.offers : choice.offers.filter(x => !g.offers.some(o => o.id === x));
  return { ...choice, offers: [...keep, id] };
}
/** Medical tasks always need a prescription; keeping someone company does not. */
export const needsRx = (s: Service, c: Category, choice: Choice, tasks: string[]) =>
  s.rx === 'must' ||
  chosen(c, choice).some(o => o.rx) ||
  (s.id === 'nursing' && c.id === 'nurse' && tasks.some(t => /Wound|Injection|IV|tube|Catheter/.test(t)));
