/**
 * User SOW modules 7, 15, 16 and 17. The client's admin team will upload the real hospital and insurer
 * lists from Excel. Everything here is a sample: no real hospital, insurer or blood bank is named.
 */
export const LAST_UPDATED = '15 Dec 2026';

// ---------------------------------------------------------------- hospitals

export type Hospital = {
  id: string;
  name: string;
  town: string;
  taluka: string;
  district: string;
  state: string;
  phone: string;
  kind: 'Multi-specialty' | 'Corporate' | 'Government' | 'NGO';
  care: string[];
  pmjay: boolean;
};
const h = (
  id: string,
  name: string,
  kind: Hospital['kind'],
  town: string,
  taluka: string,
  district: string,
  care: string[],
  pmjay = false,
): Hospital => ({ id, name, kind, town, taluka, district, state: 'GUJARAT', phone: `+91 00000 02${id.padStart(3, '0')}`, care, pmjay });
export const hospitalKinds = ['Multi-specialty', 'Corporate', 'Government', 'NGO'] as const;
export const hospitalList: Hospital[] = [
  h(
    '1',
    'SAMPLE CITY MULTI-SPECIALTY HOSPITAL',
    'Multi-specialty',
    'VADODARA',
    'VADODARA',
    'VADODARA',
    ['24x7 Emergency and trauma', 'ICU', 'Cardiology and cath lab', 'Orthopedics', 'CT and MRI'],
    true,
  ),
  h(
    '2',
    'SAMPLE SUNRISE TRUST HOSPITAL',
    'Multi-specialty',
    'PADRA',
    'PADRA',
    'VADODARA',
    ['ICU', 'Maternity and pediatrics', 'General surgery', 'Blood bank'],
    true,
  ),
  h('3', 'SAMPLE APEX CORPORATE HOSPITAL', 'Corporate', 'VADODARA', 'VADODARA', 'VADODARA', [
    '24x7 Emergency and trauma',
    'ICU',
    'NICU and PICU',
    'Cardiology and cath lab',
    'Oncology',
    'CT and MRI',
  ]),
  h(
    '4',
    'SAMPLE METRO HEART INSTITUTE',
    'Corporate',
    'AHMEDABAD',
    'AHMEDABAD CITY',
    'AHMEDABAD',
    ['Cardiology and cath lab', 'ICU', 'Dialysis'],
    true,
  ),
  h(
    '5',
    'SAMPLE CIVIL HOSPITAL',
    'Government',
    'VADODARA',
    'VADODARA',
    'VADODARA',
    ['24x7 Emergency and trauma', 'ICU', 'Dialysis', 'Blood bank', 'Maternity and pediatrics', 'General surgery', 'Orthopedics'],
    true,
  ),
  h(
    '6',
    'SAMPLE COMMUNITY HEALTH CENTRE',
    'Government',
    'KARJAN',
    'KARJAN',
    'VADODARA',
    ['Maternity and pediatrics', 'General surgery'],
    true,
  ),
  h(
    '7',
    'SAMPLE DISTRICT HOSPITAL',
    'Government',
    'ANAND',
    'ANAND',
    'ANAND',
    ['24x7 Emergency and trauma', 'Dialysis', 'Orthopedics'],
    true,
  ),
  h(
    '8',
    'SAMPLE SEVA CHARITABLE HOSPITAL',
    'NGO',
    'DABHOI',
    'DABHOI',
    'VADODARA',
    ['General surgery', 'Maternity and pediatrics', 'Dialysis'],
    true,
  ),
  h('9', 'SAMPLE JEEVAN JYOT EYE AND GENERAL TRUST', 'NGO', 'NADIAD', 'NADIAD', 'KHEDA', ['Eye surgery', 'General surgery']),
];
/** Any word may match the name, town, taluka, district or a service: "dialysis anand" finds one hospital. */
export function findHospitals(list: Hospital[], text: string, filters: { district?: string; care?: string; kind?: string } = {}) {
  const words = text
    .toLowerCase()
    .split(/[\s,]+/)
    .filter(Boolean);
  return list.filter(x => {
    const all = `${x.name} ${x.town} ${x.taluka} ${x.district} ${x.care.join(' ')}`.toLowerCase();
    return (
      words.every(w => all.includes(w)) &&
      (!filters.district || x.district === filters.district) &&
      (!filters.care || x.care.includes(filters.care)) &&
      (!filters.kind || x.kind === filters.kind)
    );
  });
}
export const PMJAY_NOTICE =
  'The hospital names, locations, contact numbers and medical specialties in this section are compiled from publicly available data on the official Ayushman Bharat PM-JAY portal (hospitals.pmjay.gov.in) only for public convenience and information. Globalize Healthcare Private Limited and the app do not create, control or certify hospital empanelment, and bear no responsibility if a hospital name, specialty or empanelment is added, suspended, removed or changed later. Please confirm live empanelment and treatment package eligibility with the hospital’s Arogya Mitra desk, the official portal or the national helpline 14555 before admission.';
export const HOSPITAL_NOTICE =
  'The hospital listings, addresses, contact details and facilities in this section are compiled from public government portals, official hospital directories and verified submissions, only to help patients find care. Globalize Healthcare Private Limited and the app do not own, run or certify these hospitals and are not liable for later changes in services, beds, emergency capacity or contact details. Please confirm with the hospital before you visit.';

// ---------------------------------------------------------------- insurance

export type Insurer = { id: string; name: string; phone: string; hospitals: string };
export const insurers: Insurer[] = [
  { id: 'a', name: 'SAMPLE HEALTH INSURANCE A', phone: '+91 00000 03001', hospitals: '9,800' },
  { id: 'b', name: 'SAMPLE GENERAL INSURANCE B', phone: '+91 00000 03002', hospitals: '11,200' },
  { id: 'c', name: 'SAMPLE ASSURANCE C', phone: '+91 00000 03003', hospitals: '7,400' },
];
export type Plan = { insurer: string; name: string; cover: string; wait: string; base: number; perks: string };
export const plans: Plan[] = [
  {
    insurer: 'a',
    name: 'Family Care',
    cover: '₹5 lakh',
    wait: '2 years for existing illness',
    base: 14200,
    perks: 'Single private room, yearly check-up',
  },
  {
    insurer: 'b',
    name: 'Health Secure',
    cover: '₹5 lakh',
    wait: '3 years for existing illness',
    base: 12600,
    perks: 'No room limit, ambulance cover',
  },
  {
    insurer: 'c',
    name: 'Senior Shield',
    cover: '₹5 lakh',
    wait: '1 year for existing illness',
    base: 19800,
    perks: 'Home treatment, 10% of each claim paid by you',
  },
];
/** The SOW asks for 18%. It may no longer apply to these policies: question 20 for the client's CA. */
export const INSURANCE_GST = 0.18;
export const premium = (base: number) => ({ base, gst: Math.round(base * INSURANCE_GST), total: base + Math.round(base * INSURANCE_GST) });
export const MEDICLAIM_NOTICE =
  'This app is only a technology platform. The insurer’s own portal decides which hospitals are in its network. Issuing, moving and renewing a policy, and settling claims, follow IRDAI rules and the insurer’s terms.';

// ---------------------------------------------------------------- blood

export const bloodGroups = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'] as const;
export type BloodGroup = (typeof bloodGroups)[number];
export const components = [
  { id: 'whole', title: 'Whole blood', volume: '350 or 450 mL', price: 1550 },
  { id: 'prbc', title: 'Packed red cells (PRBC)', volume: '200 to 250 mL', price: 1550 },
  { id: 'ffp', title: 'Fresh frozen plasma (FFP)', volume: '180 to 220 mL', price: 400 },
  { id: 'rdp', title: 'Platelets (RDP)', volume: '50 to 70 mL', price: 400 },
  { id: 'sdp', title: 'Single-donor platelets (SDP)', volume: '200 to 300 mL', price: 11000 },
  { id: 'cryo', title: 'Cryoprecipitate', volume: '15 to 20 mL', price: 250 },
];
export type BloodBank = {
  id: string;
  name: string;
  licence: string;
  address: string;
  phone: string;
  rating: string;
  km: number;
  stock: number;
};
export const bloodBanks: BloodBank[] = [
  {
    id: 'b1',
    name: 'JEEVANDAN BLOOD CENTRE',
    licence: 'SAMPLE-BB-0001',
    address: '4, RACE COURSE ROAD, VADODARA 390007',
    phone: '+91 00000 04001',
    rating: '4.8',
    km: 2.3,
    stock: 3,
  },
  {
    id: 'b2',
    name: 'RAKTA SEVA TRUST BLOOD BANK',
    licence: 'SAMPLE-BB-0002',
    address: '19, ALKAPURI, VADODARA 390007',
    phone: '+91 00000 04002',
    rating: '4.6',
    km: 3.9,
    stock: 5,
  },
  {
    id: 'b3',
    name: 'CITY HOSPITAL BLOOD BANK',
    licence: 'SAMPLE-BB-0003',
    address: 'MAIN ROAD, KARELIBAUG, VADODARA 390018',
    phone: '+91 00000 04003',
    rating: '4.5',
    km: 5.4,
    stock: 7,
  },
];
/** Sample units in stock. The same bank and group always give the same number. */
export const unitsOf = (bank: BloodBank, component: string, group: BloodGroup) =>
  (bank.stock * (bloodGroups.indexOf(group) + 2) + components.findIndex(c => c.id === component) * 3) % 9;
/** Which donors' red cells each patient can receive. */
const gives: Record<BloodGroup, BloodGroup[]> = {
  'O-': ['O-'],
  'O+': ['O+', 'O-'],
  'A-': ['A-', 'O-'],
  'A+': ['A+', 'A-', 'O+', 'O-'],
  'B-': ['B-', 'O-'],
  'B+': ['B+', 'B-', 'O+', 'O-'],
  'AB-': ['AB-', 'A-', 'B-', 'O-'],
  'AB+': [...bloodGroups],
};
export const donorsFor = (patient: BloodGroup) => gives[patient];
export const sampleDonors: { id: string; name: string; group: BloodGroup; km: number }[] = [
  { id: 'd1', name: 'Donor 1', group: 'O-', km: 1.4 },
  { id: 'd2', name: 'Donor 2', group: 'B+', km: 2.2 },
  { id: 'd3', name: 'Donor 3', group: 'O+', km: 2.9 },
  { id: 'd4', name: 'Donor 4', group: 'A+', km: 3.1 },
  { id: 'd5', name: 'Donor 5', group: 'AB+', km: 4.6 },
  { id: 'd6', name: 'Donor 6', group: 'A-', km: 5.0 },
];
export const NBTC_WARNING = 'Buying or selling human blood is a crime. Donate only at a licensed blood bank. Never ask for or offer money.';
