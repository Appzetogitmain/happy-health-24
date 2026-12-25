import type { CategoryId } from '../categories/registry';

export type AcceptedMime = 'application/pdf' | 'image/jpeg' | 'image/png' | 'image/webp';

export type OnboardingDocDef = {
  id: string;
  title: string;
  required: boolean;
  acceptedMime: AcceptedMime[];
  expires?: boolean;
  /** If set, this doc is auto-fetched from the shared baseline KYC store instead of re-uploaded per service. */
  sharedKey?: 'pan' | 'aadhaar' | 'business_reg' | 'gstin' | 'cancelled_cheque' | 'address_proof' | 'hfr_id' | 'hpr_id';
  note?: string;
  /** When set, only required/shown if the matching conditional toggle or sub-type is enabled. */
  whenToggle?: string;
  whenSubType?: string[];
};

export type OnboardingFieldKind = 'text' | 'number' | 'multiline' | 'phone' | 'boolean' | 'chips';

export type OnboardingFieldDef = {
  key: string;
  label: string;
  kind: OnboardingFieldKind;
  required?: boolean;
  placeholder?: string;
  options?: string[];
  helper?: string;
};

export type OnboardingToggleDef = {
  key: string;
  label: string;
  helper: string;
};

export type ModuleOnboardingConfig = {
  moduleId: string;
  categoryId: CategoryId;
  label: string;
  shortLabel: string;
  authority: string;
  gstExemptEligible?: boolean;
  conditionalToggles?: OnboardingToggleDef[];
  subTypes?: { key: string; label: string }[];
  docs: OnboardingDocDef[];
  profileFields: OnboardingFieldDef[];
  adminChecklist: string[];
};

const PDF_OR_IMG: AcceptedMime[] = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'];
const IMG_ONLY: AcceptedMime[] = ['image/jpeg', 'image/png', 'image/webp'];

/** Shared baseline KYC documents collected ONCE and auto-fetched across all 17 services. */
export const COMMON_ONBOARDING_DOCS: OnboardingDocDef[] = [
  { id: 'pan', title: 'PAN card', required: true, acceptedMime: PDF_OR_IMG, sharedKey: 'pan', note: 'Entity or proprietor PAN' },
  { id: 'aadhaar', title: 'Aadhaar / Photo ID', required: true, acceptedMime: PDF_OR_IMG, sharedKey: 'aadhaar', note: 'Owner or authorized signatory ID' },
  { id: 'business_reg', title: 'Business registration certificate', required: true, acceptedMime: PDF_OR_IMG, sharedKey: 'business_reg', note: 'Proprietorship, Partnership, LLP or Pvt. Ltd.' },
  { id: 'gstin_doc', title: 'GST certificate', required: false, acceptedMime: PDF_OR_IMG, sharedKey: 'gstin', note: 'Optional if GST-exempt clinical service' },
  { id: 'cancelled_cheque', title: 'Cancelled cheque / passbook', required: true, acceptedMime: IMG_ONLY, sharedKey: 'cancelled_cheque', note: 'Account name must match PAN' },
  { id: 'address_proof', title: 'Premises address proof', required: true, acceptedMime: PDF_OR_IMG, sharedKey: 'address_proof', note: 'Electricity bill or rent agreement' },
  { id: 'hfr_id_doc', title: 'ABDM HFR ID (Facility)', required: false, acceptedMime: PDF_OR_IMG, sharedKey: 'hfr_id', note: 'Recommended for digital health discovery' },
  { id: 'hpr_id_doc', title: 'ABDM HPR ID (Professional)', required: false, acceptedMime: PDF_OR_IMG, sharedKey: 'hpr_id', note: 'Recommended for doctors & clinicians' },
];

export const COMMON_BASELINE_FIELDS: OnboardingFieldDef[] = [
  { key: 'legalBusinessName', label: 'Legal business name', kind: 'text', required: true, placeholder: 'Care Health Pvt. Ltd.' },
  { key: 'ownerName', label: 'Owner / authorized signatory', kind: 'text', required: true, placeholder: 'Dr. A. Shah' },
  { key: 'panNumber', label: 'PAN number', kind: 'text', required: true, placeholder: 'ABCDE1234F' },
  { key: 'gstExempt', label: 'GST-exempt clinical service', kind: 'boolean', helper: 'Check only for eligible healthcare services' },
  { key: 'gstin', label: 'GSTIN', kind: 'text', placeholder: '24ABCDE1234F1Z5' },
  { key: 'bankAccount', label: 'Bank account number', kind: 'number', required: true, placeholder: '9–18 digits' },
  { key: 'ifsc', label: 'IFSC code', kind: 'text', required: true, placeholder: 'HDFC0001234' },
  { key: 'operationalHours', label: 'Operational hours', kind: 'text', required: true, placeholder: '9:00 am – 8:00 pm' },
  { key: 'servicePincodes', label: 'City / PIN codes served', kind: 'text', required: true, placeholder: '390007, 390018, 390020' },
  { key: 'whatsappNumber', label: 'Consent-based WhatsApp / phone', kind: 'phone', required: true, placeholder: '98250 55512' },
  { key: 'abdmHfrId', label: 'ABDM HFR ID (optional)', kind: 'text', placeholder: 'IN2410000123' },
  { key: 'abdmHprId', label: 'ABDM HPR ID (optional)', kind: 'text', placeholder: '12-3456-7890-1234' },
];

/** Complete config-driven definitions for all 17 HappyHelp24 healthcare service modules. */
export const SERVICE_ONBOARDING_CONFIG: Record<CategoryId, ModuleOnboardingConfig> = {
  doctor: {
    moduleId: 'MODULE_3',
    categoryId: 'doctor',
    label: 'Doctor or specialist',
    shortLabel: 'Doctors',
    authority: 'State Medical Council, NMC & ABDM HPR',
    gstExemptEligible: true,
    docs: [
      { id: 'degree', title: 'MBBS / MD / MS / BDS / AYUSH degree', required: true, acceptedMime: PDF_OR_IMG },
      { id: 'council', title: 'Medical council registration', required: true, acceptedMime: PDF_OR_IMG, expires: true },
      { id: 'hpr_id_doc', title: 'ABDM HPR ID', required: false, acceptedMime: PDF_OR_IMG, sharedKey: 'hpr_id', note: 'Auto-fetched from baseline KYC' },
      { id: 'telemed_undertaking', title: 'Telemedicine undertaking', required: true, acceptedMime: PDF_OR_IMG, note: 'Signed Telemedicine Practice Guidelines form' },
    ],
    profileFields: [
      { key: 'specialty', label: 'Specialty', kind: 'text', required: true, placeholder: 'General Medicine' },
      { key: 'experienceYears', label: 'Years of experience', kind: 'number', required: true, placeholder: '10' },
      { key: 'languages', label: 'Languages spoken', kind: 'chips', options: ['English', 'Hindi', 'Gujarati', 'Marathi', 'Tamil', 'Telugu', 'Bengali', 'Kannada'] },
      { key: 'consultationModes', label: 'Consultation fees offered', kind: 'chips', options: ['Clinic OPD', 'Video', 'Audio', 'Chat', 'Home visit'] },
      { key: 'digitalSignatureRef', label: 'Digital signature name / ref', kind: 'text', placeholder: 'Dr. A. Shah (Reg. G-45821)' },
      { key: 'slotSchedule', label: 'Slot schedule', kind: 'text', placeholder: 'Mon–Sat · 10 am–1 pm, 5–8 pm (15 min)' },
    ],
    adminChecklist: [
      'Degree certificate matches declared specialty',
      'NMC / State Medical Council registration is active',
      'Signed telemedicine undertaking uploaded',
      'Schedule X prescribing restriction acknowledged',
    ],
  },

  pharmacy: {
    moduleId: 'MODULE_4',
    categoryId: 'pharmacy',
    label: 'Retail pharmacy',
    shortLabel: 'Pharmacy',
    authority: 'State Drug Control Department (FDA) & GST',
    docs: [
      { id: 'drug', title: 'Retail drug licence (Form 20/21)', required: true, acceptedMime: PDF_OR_IMG, expires: true },
      { id: 'pharmacist', title: 'Registered pharmacist cert & council reg.', required: true, acceptedMime: PDF_OR_IMG },
      { id: 'hfr_id_doc', title: 'ABDM HFR ID', required: false, acceptedMime: PDF_OR_IMG, sharedKey: 'hfr_id', note: 'Auto-fetched from baseline KYC' },
      { id: 'shop_est', title: 'Shop & Establishment licence', required: true, acceptedMime: PDF_OR_IMG, expires: true },
      { id: 'fssai', title: 'FSSAI licence (supplements)', required: false, acceptedMime: PDF_OR_IMG, note: 'Optional unless selling supplements' },
    ],
    profileFields: [
      { key: 'storeTimings', label: 'Store timings', kind: 'text', required: true, placeholder: '8:00 am – 10:30 pm' },
      { key: 'deliveryPins', label: 'Delivery PIN codes', kind: 'text', required: true, placeholder: '390007, 390018' },
      { key: 'ownRiderRoster', label: 'Own rider count / roster', kind: 'text', placeholder: '2 riders (Imran, Rohan)' },
      { key: 'substituteAllowed', label: 'Generic substitute allowed (with patient consent)', kind: 'boolean', helper: 'Pharmacist may propose same-salt alternatives' },
      { key: 'rxVerificationSla', label: 'Prescription verification SLA', kind: 'text', placeholder: '10 minutes' },
    ],
    adminChecklist: [
      'Form 20/21 retail drug licence active for store address',
      'Registered pharmacist assigned during open hours',
      'Shop & Establishment licence matches entity name',
      'Schedule X & narcotic items blocked from online catalogue',
    ],
  },

  laboratory: {
    moduleId: 'MODULE_6',
    categoryId: 'laboratory',
    label: 'Pathology laboratory',
    shortLabel: 'Lab',
    authority: 'CEA, SPCB BMW & NABL',
    gstExemptEligible: true,
    docs: [
      { id: 'clinical', title: 'CEA registration', required: true, acceptedMime: PDF_OR_IMG, expires: true },
      { id: 'pathologist', title: 'Pathologist / Microbiologist reg.', required: true, acceptedMime: PDF_OR_IMG },
      { id: 'lab_bmw', title: 'BMW authorization (SPCB)', required: true, acceptedMime: PDF_OR_IMG, expires: true },
      { id: 'nabl', title: 'NABL accreditation certificate', required: false, acceptedMime: PDF_OR_IMG, expires: true, note: 'Optional trust badge' },
    ],
    profileFields: [
      { key: 'testCatalogue', label: 'Core test catalogue', kind: 'multiline', required: true, placeholder: 'CBC, HbA1c, Lipid Profile, Thyroid T3/T4/TSH' },
      { key: 'fastingInstructions', label: 'Default fasting instructions', kind: 'text', placeholder: '10–12 hrs fasting for Lipid & FBS' },
      { key: 'homeCollectionPins', label: 'Home-collection PIN codes', kind: 'text', required: true, placeholder: '390007, 390018, 390011' },
      { key: 'phlebotomistRoster', label: 'Phlebotomist / rider roster', kind: 'text', placeholder: '2 home-collection staff' },
      { key: 'reportTat', label: 'Standard report TAT', kind: 'text', required: true, placeholder: '8–12 hours' },
    ],
    adminChecklist: [
      'Clinical Establishment registration valid for lab site',
      'MD Pathologist / Microbiologist authorised to sign reports',
      'Bio-Medical Waste (SPCB) authorization active',
      'Sample cold-chain & fasting prep instructions verified',
    ],
  },

  ambulance: {
    moduleId: 'MODULE_16',
    categoryId: 'ambulance',
    label: 'Ambulance service',
    shortLabel: 'Ambulance',
    authority: 'RTO (Vahan) & Local Health Dept.',
    gstExemptEligible: true,
    docs: [
      { id: 'amb_rc', title: 'Commercial vehicle RC (Ambulance)', required: true, acceptedMime: PDF_OR_IMG, expires: true },
      { id: 'amb_fitness', title: 'Vehicle fitness certificate', required: true, acceptedMime: PDF_OR_IMG, expires: true },
      { id: 'amb_permit', title: 'RTO ambulance permit', required: true, acceptedMime: PDF_OR_IMG, expires: true },
      { id: 'amb_insurance', title: 'Commercial vehicle insurance', required: true, acceptedMime: PDF_OR_IMG, expires: true },
      { id: 'amb_puc', title: 'PUC certificate', required: true, acceptedMime: PDF_OR_IMG, expires: true },
      { id: 'amb_dl', title: 'Driver commercial licence + badge', required: true, acceptedMime: PDF_OR_IMG, expires: true },
      { id: 'amb_rto_health', title: 'Local RTO / Health dept. reg.', required: true, acceptedMime: PDF_OR_IMG, expires: true },
    ],
    profileFields: [
      { key: 'fleetTypes', label: 'Fleet types available', kind: 'chips', required: true, options: ['BLS', 'ALS / ICU', 'AC', 'Non-AC', 'Neonatal'] },
      { key: 'onboardEquipment', label: 'Onboard equipment', kind: 'multiline', placeholder: 'Oxygen cylinder, stretcher, cardiac monitor, suction' },
      { key: 'rateCardSummary', label: 'Base fare + per-km rate card', kind: 'text', required: true, placeholder: '₹800 base + ₹25/km' },
      { key: 'dispatchPhone24x7', label: '24×7 dispatch phone', kind: 'phone', required: true, placeholder: '98250 77665' },
    ],
    adminChecklist: [
      'RC, fitness, permit, insurance & PUC valid on Vahan',
      'Commercial driver licence & badge verified',
      'Private non-surge base + per-km rate card confirmed',
      '24×7 dispatch line reachable',
    ],
  },

  wholesale_pharmacy: {
    moduleId: 'MODULE_5',
    categoryId: 'wholesale_pharmacy',
    label: 'Wholesale pharmacy',
    shortLabel: 'Wholesale',
    authority: 'State Drug Control (20B/21B) & GST',
    conditionalToggles: [
      { key: 'stocksColdChain', label: 'Stocks insulin or vaccines (cold chain)', helper: 'Requires cold-chain storage proof' },
    ],
    docs: [
      { id: 'wholesale_drug', title: 'Wholesale drug licence (Form 20B/21B)', required: true, acceptedMime: PDF_OR_IMG, expires: true },
      { id: 'gstin_doc', title: 'GSTIN certificate', required: true, acceptedMime: PDF_OR_IMG, sharedKey: 'gstin', note: 'Auto-fetched from baseline KYC' },
      { id: 'wholesale_trade', title: 'Trade licence', required: true, acceptedMime: PDF_OR_IMG, expires: true },
      { id: 'competent_person', title: 'Competent person / pharmacist details', required: true, acceptedMime: PDF_OR_IMG },
      { id: 'cold_chain_proof', title: 'Cold-chain storage proof', required: true, acceptedMime: PDF_OR_IMG, whenToggle: 'stocksColdChain', note: 'Required for insulin & vaccines' },
    ],
    profileFields: [
      { key: 'warehouseAddress', label: 'Warehouse address', kind: 'multiline', required: true, placeholder: 'Plot 14, GIDC Makarpura, Vadodara' },
      { key: 'moq', label: 'Minimum order value (MOQ ₹)', kind: 'number', required: true, placeholder: '10000' },
      { key: 'bulkPriceTiers', label: 'Bulk price tiers', kind: 'multiline', placeholder: '₹10k+: 5% off · ₹50k+: 10% off' },
      { key: 'creditTerms', label: 'Credit terms', kind: 'text', placeholder: '15 days for verified clinics' },
      { key: 'b2bPinsDistricts', label: 'B2B PIN codes / districts served', kind: 'text', required: true, placeholder: 'Vadodara, Anand, Bharuch' },
    ],
    adminChecklist: [
      'Form 20B/21B active for declared warehouse',
      'GSTIN verified for B2B tax invoicing',
      'Cold-chain validation checked if storing vaccines/insulin',
      'Competent person credentials confirmed',
    ],
  },

  radiology: {
    moduleId: 'MODULE_7',
    categoryId: 'radiology',
    label: 'Radiology & imaging',
    shortLabel: 'Radiology',
    authority: 'AERB (e-LORA) & District PCPNDT',
    gstExemptEligible: true,
    conditionalToggles: [
      { key: 'offersUltrasound', label: 'Offers Ultrasound (USG)', helper: 'Makes PCPNDT registration mandatory' },
    ],
    docs: [
      { id: 'aerb', title: 'AERB registration (X-ray / CT)', required: true, acceptedMime: PDF_OR_IMG, expires: true },
      { id: 'rad_pcpndt', title: 'PCPNDT registration (Ultrasound)', required: true, acceptedMime: PDF_OR_IMG, expires: true, whenToggle: 'offersUltrasound', note: 'Mandatory for Ultrasound scans' },
      { id: 'radiologist', title: 'Radiologist council registration', required: true, acceptedMime: PDF_OR_IMG },
      { id: 'rad_cea_bmw', title: 'CEA & BMW authorization', required: true, acceptedMime: PDF_OR_IMG, expires: true },
    ],
    profileFields: [
      { key: 'scanTypes', label: 'Scan types offered', kind: 'chips', required: true, options: ['X-Ray', 'Ultrasound', 'CT Scan', 'MRI', 'Mammography', 'ECG'] },
      { key: 'machineSpecs', label: 'Machine specs', kind: 'multiline', placeholder: '1.5T MRI, 64-slice CT, Digital DR X-ray' },
      { key: 'prepInstructions', label: 'Patient prep instructions', kind: 'text', placeholder: 'Full bladder for pelvic USG; metal-free for MRI' },
      { key: 'slotTiming', label: 'Slot timing', kind: 'text', placeholder: '8:00 am – 8:00 pm (20 min slots)' },
      { key: 'dicomReportTat', label: 'DICOM / PDF report TAT', kind: 'text', required: true, placeholder: '4–6 hours' },
    ],
    adminChecklist: [
      'AERB safety licence active for radiation machines',
      'PCPNDT certificate valid when USG is enabled',
      'No sex-determination language anywhere on profile',
      'MD Radiologist registration verified',
    ],
  },

  blood_bank: {
    moduleId: 'MODULE_8',
    categoryId: 'blood_bank',
    label: 'Blood bank',
    shortLabel: 'Blood bank',
    authority: 'CDSCO / State FDA (Form 28-C/28-E)',
    gstExemptEligible: true,
    docs: [
      { id: 'bb_licence', title: 'Blood bank licence (Form 28-C/28-E)', required: true, acceptedMime: PDF_OR_IMG, expires: true },
      { id: 'bb_mo', title: 'Medical officer / transfusion specialist reg.', required: true, acceptedMime: PDF_OR_IMG },
      { id: 'bb_bmw', title: 'BMW authorization (SPCB)', required: true, acceptedMime: PDF_OR_IMG, expires: true },
      { id: 'bb_nabl', title: 'NABL certificate', required: false, acceptedMime: PDF_OR_IMG, expires: true, note: 'Optional trust badge' },
    ],
    profileFields: [
      { key: 'componentsStocked', label: 'Components stocked', kind: 'chips', required: true, options: ['Whole Blood', 'PRBC', 'Platelets (RDP/SDP)', 'FFP Plasma', 'Cryo'] },
      { key: 'liveStockSummary', label: 'Opening stock by blood group', kind: 'multiline', placeholder: 'O+: 18, A+: 12, B+: 15, AB+: 6, O-: 3' },
      { key: 'crossMatchCharges', label: 'Cross-match & processing charges (₹)', kind: 'number', required: true, placeholder: '1450' },
      { key: 'bbEmergencyPhone', label: '24×7 emergency desk phone', kind: 'phone', required: true, placeholder: '98250 11008' },
    ],
    adminChecklist: [
      'Form 28-C/28-E blood bank licence verified active',
      'Transfusion specialist / Medical officer on file',
      'Component pricing follows NBTC / state cap guidelines',
      '24×7 emergency desk number confirmed',
    ],
  },

  ivf: {
    moduleId: 'MODULE_9',
    categoryId: 'ivf',
    label: 'IVF & fertility',
    shortLabel: 'IVF',
    authority: 'ART Act 2021 Registry & PCPNDT',
    gstExemptEligible: true,
    docs: [
      { id: 'art_reg', title: 'ART Act 2021 clinic / bank reg.', required: true, acceptedMime: PDF_OR_IMG, expires: true },
      { id: 'ivf_creds', title: 'Gynecologist / embryologist credentials', required: true, acceptedMime: PDF_OR_IMG },
      { id: 'ivf_pcpndt', title: 'PCPNDT registration', required: true, acceptedMime: PDF_OR_IMG, expires: true },
      { id: 'ivf_cea', title: 'CEA registration', required: true, acceptedMime: PDF_OR_IMG, expires: true },
      { id: 'hfr_id_doc', title: 'ABDM HFR ID', required: false, acceptedMime: PDF_OR_IMG, sharedKey: 'hfr_id', note: 'Auto-fetched from baseline KYC' },
      { id: 'hpr_id_doc', title: 'ABDM HPR ID', required: false, acceptedMime: PDF_OR_IMG, sharedKey: 'hpr_id', note: 'Auto-fetched from baseline KYC' },
    ],
    profileFields: [
      { key: 'artPackages', label: 'Packages offered', kind: 'chips', required: true, options: ['IUI', 'IVF', 'ICSI', 'Egg Freezing', 'Embryo Freezing'] },
      { key: 'successDisclosureAck', label: 'Success-rate disclosure complies with ART Act', kind: 'boolean', required: true, helper: 'No misleading guaranteed-pregnancy claims' },
      { key: 'counselingEmi', label: 'Counseling & EMI options', kind: 'text', placeholder: 'Free first counseling · 0% EMI via partners' },
      { key: 'labTieUps', label: 'Partner lab / donor bank tie-ups', kind: 'text', placeholder: 'Registered ART Bank & genetics lab' },
    ],
    adminChecklist: [
      'ART Act 2021 & PCPNDT registrations both active',
      'Lead gynecologist & embryologist credentials verified',
      'No prohibited sex-selection or guarantee wording',
      'Counselling & consent protocol confirmed',
    ],
  },

  oxygen: {
    moduleId: 'MODULE_10',
    categoryId: 'oxygen',
    label: 'Oxygen supply',
    shortLabel: 'Oxygen',
    authority: 'PESO & State Drug Control',
    conditionalToggles: [
      { key: 'storesCylinders', label: 'Stores compressed gas cylinders on site', helper: 'Makes PESO storage licence mandatory' },
    ],
    docs: [
      { id: 'oxy_peso', title: 'PESO medical oxygen storage licence', required: true, acceptedMime: PDF_OR_IMG, expires: true, whenToggle: 'storesCylinders', note: 'Required if storing cylinders' },
      { id: 'oxy_drug', title: 'Medical gas drug licence', required: true, acceptedMime: PDF_OR_IMG, expires: true },
      { id: 'gstin_doc', title: 'GSTIN certificate', required: true, acceptedMime: PDF_OR_IMG, sharedKey: 'gstin', note: 'Auto-fetched from baseline KYC' },
      { id: 'oxy_trade', title: 'Trade licence', required: true, acceptedMime: PDF_OR_IMG, expires: true },
    ],
    profileFields: [
      { key: 'cylinderSizes', label: 'Cylinders & concentrators', kind: 'chips', required: true, options: ['B-type (10L)', 'D-type (46.7L)', '5L Concentrator', '10L Concentrator', 'Refill'] },
      { key: 'buyRentRates', label: 'Buy / rent rates', kind: 'text', required: true, placeholder: 'Rent ₹450/day · Refill ₹600' },
      { key: 'securityDeposit', label: 'Refundable security deposit (₹)', kind: 'number', placeholder: '5000' },
      { key: 'refillTat', label: 'Refill / delivery TAT', kind: 'text', required: true, placeholder: 'Within 90 minutes' },
      { key: 'oxy24x7', label: '24×7 emergency coverage', kind: 'boolean', helper: 'Night-time emergency refills & swaps' },
    ],
    adminChecklist: [
      'PESO licence verified if cylinders stored on premises',
      'Medical gas drug licence & purity certificates valid',
      'Clear refundable deposit & buy/rent pricing disclosed',
      '24×7 emergency refill TAT confirmed',
    ],
  },

  nursing: {
    moduleId: 'MODULE_11',
    categoryId: 'nursing',
    label: 'Nursing & caretakers',
    shortLabel: 'Nursing',
    authority: 'State Nursing Council & Labour Reg.',
    docs: [
      { id: 'nur_agency', title: 'Agency / Shop & Establishment reg.', required: true, acceptedMime: PDF_OR_IMG, expires: true },
      { id: 'nur_council', title: 'GNM / B.Sc. & State Nursing Council reg.', required: true, acceptedMime: PDF_OR_IMG, expires: true },
      { id: 'nur_caretaker_cert', title: 'Caretaker training certificate', required: true, acceptedMime: PDF_OR_IMG },
      { id: 'nur_police', title: 'Staff police verification + Aadhaar', required: true, acceptedMime: PDF_OR_IMG },
    ],
    profileFields: [
      { key: 'shiftOptions', label: 'Shift options', kind: 'chips', required: true, options: ['Visit', '12-hr shift', '24-hr shift', 'Live-in'] },
      { key: 'skillTiers', label: 'Skill tiers offered', kind: 'chips', options: ['Attendant', 'GNM Nurse', 'B.Sc. Nurse', 'Home ICU Nurse', 'Elder care'] },
      { key: 'nursingRateCard', label: 'Hourly / daily / monthly rate card', kind: 'multiline', required: true, placeholder: 'Attendant ₹800/12hr · Nurse ₹1,400/12hr' },
      { key: 'replacementPolicy', label: 'Replacement policy', kind: 'text', placeholder: 'Backup staff sent within 4 hours' },
    ],
    adminChecklist: [
      'GNM / B.Sc. registrations active with State Nursing Council',
      'Police verification checked for all deployed staff',
      'Clear replacement SLA & refund rules on file',
    ],
  },

  rehab: {
    moduleId: 'MODULE_12',
    categoryId: 'rehab',
    label: 'Rehabilitation & physio',
    shortLabel: 'Physio',
    authority: 'State Physiotherapy Council & CEA',
    gstExemptEligible: true,
    docs: [
      { id: 'rehab_bpt', title: 'BPT / MPT & State Physiotherapy Council reg.', required: true, acceptedMime: PDF_OR_IMG, expires: true },
      { id: 'rehab_speech_ot', title: 'Speech / occupational therapist degree', required: false, acceptedMime: PDF_OR_IMG, note: 'Optional if offered' },
      { id: 'rehab_clinic_reg', title: 'Clinic registration', required: true, acceptedMime: PDF_OR_IMG, expires: true },
    ],
    profileFields: [
      { key: 'conditionsTreated', label: 'Conditions treated', kind: 'chips', required: true, options: ['Back / Neck Pain', 'Stroke Recovery', 'Post-Surgery', 'Sports Injury', 'Pediatric', 'Speech'] },
      { key: 'homeVsClinicFees', label: 'Home-visit vs clinic fees', kind: 'text', required: true, placeholder: 'Clinic ₹500 · Home visit ₹850' },
      { key: 'sessionDuration', label: 'Session duration', kind: 'text', placeholder: '45–60 minutes' },
      { key: 'equipmentCarried', label: 'Portable equipment carried', kind: 'text', placeholder: 'TENS, ultrasound, resistance bands' },
    ],
    adminChecklist: [
      'BPT / MPT degree & state council reg. verified',
      'Clinic registration valid for declared address',
      'Separate home-visit vs clinic fees confirmed',
    ],
  },

  hospital: {
    moduleId: 'MODULE_13',
    categoryId: 'hospital',
    label: 'Hospitals & packages',
    shortLabel: 'Hospitals',
    authority: 'CEA, Fire Dept., SPCB & NABH',
    gstExemptEligible: true,
    docs: [
      { id: 'hosp_cea', title: 'Hospital / Nursing Home reg. (CEA)', required: true, acceptedMime: PDF_OR_IMG, expires: true },
      { id: 'hospital_fire_noc', title: 'Fire safety NOC', required: true, acceptedMime: PDF_OR_IMG, expires: true },
      { id: 'hosp_bmw', title: 'Pollution / BMW authorization', required: true, acceptedMime: PDF_OR_IMG, expires: true },
      { id: 'hfr_id_doc', title: 'ABDM HFR ID', required: true, acceptedMime: PDF_OR_IMG, sharedKey: 'hfr_id', note: 'Auto-fetched from baseline KYC' },
      { id: 'hosp_ms', title: 'Medical superintendent registration', required: true, acceptedMime: PDF_OR_IMG },
      { id: 'hosp_pmjay', title: 'PM-JAY empanelment certificate', required: false, acceptedMime: PDF_OR_IMG, note: 'Optional Ayushman badge' },
      { id: 'hosp_nabh', title: 'NABH accreditation certificate', required: false, acceptedMime: PDF_OR_IMG, expires: true, note: 'Optional quality badge' },
    ],
    profileFields: [
      { key: 'departments', label: 'Key departments', kind: 'chips', required: true, options: ['Emergency', 'Cardiology', 'Ortho', 'Maternity', 'ICU', 'Pediatrics', 'Neuro', 'Oncology'] },
      { key: 'liveBeds', label: 'Bed types & live counts', kind: 'multiline', required: true, placeholder: 'General 40 · Semi-Pvt 18 · ICU 12 · NICU 6 · Oxygen 25' },
      { key: 'hospEmergencyDesk', label: 'Emergency desk phone', kind: 'phone', required: true, placeholder: '0265 233 0108' },
      { key: 'surgeryPackages', label: 'Major surgery packages', kind: 'multiline', placeholder: 'Cataract ₹25k · Knee replacement ₹1.8L' },
      { key: 'tpaTieUps', label: 'TPA / insurance tie-ups', kind: 'text', placeholder: 'Star Health, HDFC Ergo, Medi Assist, PM-JAY' },
    ],
    adminChecklist: [
      'CEA registration, Fire NOC & BMW authorization all active',
      'Medical superintendent credentials verified',
      'ABDM HFR ID matched to hospital name & address',
      'PM-JAY & NABH badges verified if uploaded',
    ],
  },

  mediclaim: {
    moduleId: 'MODULE_14',
    categoryId: 'mediclaim',
    label: 'Mediclaim & insurance',
    shortLabel: 'Insurance',
    authority: 'IRDAI Regulatory Portal',
    docs: [
      { id: 'irdai_licence', title: 'IRDAI Broker / Corporate Agent / PoSP licence', required: true, acceptedMime: PDF_OR_IMG, expires: true },
      { id: 'insurer_letters', title: 'Insurer appointment letters', required: true, acceptedMime: PDF_OR_IMG },
      { id: 'gstin_doc', title: 'GSTIN certificate', required: true, acceptedMime: PDF_OR_IMG, sharedKey: 'gstin', note: 'Auto-fetched from baseline KYC' },
    ],
    profileFields: [
      { key: 'partnerInsurers', label: 'Partner insurers', kind: 'text', required: true, placeholder: 'Star Health, Care, Niva Bupa, HDFC Ergo' },
      { key: 'policyTypes', label: 'Product types', kind: 'chips', required: true, options: ['Individual', 'Family Floater', 'Senior Citizen', 'Top-Up', 'Critical Illness'] },
      { key: 'cashlessDeskContact', label: 'Cashless desk contact', kind: 'phone', required: true, placeholder: '98250 33014' },
      { key: 'claimAssistSla', label: 'Claim-assistance SLA', kind: 'text', placeholder: 'Response within 30 minutes' },
    ],
    adminChecklist: [
      'IRDAI licence verified active & not blacklisted',
      'Valid insurer appointment letters on file',
      'No misleading coverage or payout guarantees',
    ],
  },

  equipment: {
    moduleId: 'MODULE_15',
    categoryId: 'equipment',
    label: 'Equipment & resale',
    shortLabel: 'Equipment',
    authority: 'GST, Trade Licensing & Biomedical QA',
    docs: [
      { id: 'gstin_doc', title: 'GSTIN certificate', required: true, acceptedMime: PDF_OR_IMG, sharedKey: 'gstin', note: 'Auto-fetched from baseline KYC' },
      { id: 'eq_trade', title: 'Trade licence', required: true, acceptedMime: PDF_OR_IMG, expires: true },
      { id: 'eq_dealer_auth', title: 'Manufacturer / dealer authorization', required: true, acceptedMime: PDF_OR_IMG, note: 'For new medical devices' },
      { id: 'eq_calibration_sop', title: 'Biomedical calibration / sanitization SOP', required: true, acceptedMime: PDF_OR_IMG, note: 'For rental & refurbished gear' },
    ],
    profileFields: [
      { key: 'equipCategories', label: 'Equipment categories', kind: 'chips', required: true, options: ['ICU Bed', 'Wheelchair', 'BiPAP / CPAP', 'Patient Monitor', 'Suction', 'Walker'] },
      { key: 'conditionTags', label: 'Condition / plan tags', kind: 'chips', options: ['New', 'Refurbished', 'Rental', 'Resale'] },
      { key: 'eqDeposit', label: 'Security deposit (₹)', kind: 'number', placeholder: '3000' },
      { key: 'eqWarranty', label: 'Warranty / replacement terms', kind: 'text', placeholder: '12 mo warranty (new) · 6 mo (refurbished)' },
      { key: 'eqInstallFee', label: 'Delivery & installation fee (₹)', kind: 'number', placeholder: '500' },
    ],
    adminChecklist: [
      'Trade licence & GSTIN verified active',
      'Biomedical calibration & sanitization SOP signed',
      'Condition tags (New / Refurbished / Rental) clearly separated',
    ],
  },

  hearse: {
    moduleId: 'MODULE_17',
    categoryId: 'hearse',
    label: 'Hearse van (Shavvahini)',
    shortLabel: 'Hearse',
    authority: 'RTO (Vahan) & Municipal / Trust Reg.',
    gstExemptEligible: true,
    docs: [
      { id: 'hearse_rc', title: 'Commercial vehicle RC', required: true, acceptedMime: PDF_OR_IMG, expires: true },
      { id: 'hearse_permit', title: 'RTO permit', required: true, acceptedMime: PDF_OR_IMG, expires: true },
      { id: 'hearse_insurance', title: 'Vehicle insurance', required: true, acceptedMime: PDF_OR_IMG, expires: true },
      { id: 'hearse_puc', title: 'PUC certificate', required: true, acceptedMime: PDF_OR_IMG, expires: true },
      { id: 'hearse_dl', title: 'Driver commercial licence + ID', required: true, acceptedMime: PDF_OR_IMG, expires: true },
      { id: 'hearse_trust', title: 'Municipal / Trust / NGO registration', required: false, acceptedMime: PDF_OR_IMG, note: 'If operated by a trust or NGO' },
    ],
    profileFields: [
      { key: 'hearseType', label: 'Vehicle type', kind: 'chips', required: true, options: ['Standard', 'AC', 'Freezer-box'] },
      { key: 'hearseDispatch24x7', label: '24×7 dispatch phone', kind: 'phone', required: true, placeholder: '98250 11217' },
      { key: 'hearseLocalRate', label: 'Fixed local rate (₹)', kind: 'number', required: true, placeholder: '1800' },
      { key: 'hearseOutstationRate', label: 'Per-km outstation rate (₹/km)', kind: 'number', required: true, placeholder: '22' },
    ],
    adminChecklist: [
      'Separate vehicle RC verified distinct from emergency ambulance',
      'Permit, insurance, PUC & driver DL active',
      'Fixed local & per-km outstation rates clearly displayed',
    ],
  },

  therapies: {
    moduleId: 'MODULE_18',
    categoryId: 'therapies',
    label: 'Therapies, wellness & gym',
    shortLabel: 'Wellness',
    authority: 'AYUSH, CEA or Municipal Trade Body',
    subTypes: [
      { key: 'ayurveda', label: 'Ayurveda' },
      { key: 'dental', label: 'Dental' },
      { key: 'eye', label: 'Eye care' },
      { key: 'dialysis', label: 'Dialysis' },
      { key: 'optician', label: 'Optician' },
      { key: 'gym', label: 'Gym / Fitness' },
    ],
    docs: [
      { id: 'well_ayush', title: 'BAMS degree & AYUSH registration', required: true, acceptedMime: PDF_OR_IMG, expires: true, whenSubType: ['ayurveda'] },
      { id: 'well_clinical', title: 'BDS / Ophthalmology / Nephrology + CEA', required: true, acceptedMime: PDF_OR_IMG, expires: true, whenSubType: ['dental', 'eye', 'dialysis'] },
      { id: 'well_trade_trainer', title: 'Trade licence + trainer certificate', required: true, acceptedMime: PDF_OR_IMG, expires: true, whenSubType: ['optician', 'gym'] },
    ],
    profileFields: [
      { key: 'serviceMenu', label: 'Service menu', kind: 'multiline', required: true, placeholder: 'Abhyanga massage, scaling, eye check, monthly pass' },
      { key: 'sessionPricing', label: 'Session / pass pricing', kind: 'text', required: true, placeholder: '₹800/session · ₹1,999/month pass' },
      { key: 'facilities', label: 'Facilities list', kind: 'text', placeholder: 'AC rooms, parking, locker, changing room' },
      { key: 'wellTimings', label: 'Opening timings', kind: 'text', placeholder: '6:00 am – 9:30 pm' },
      { key: 'doctorAvailable', label: 'Qualified doctor on site', kind: 'boolean', helper: 'Required for clinical therapies & dialysis' },
    ],
    adminChecklist: [
      'Sub-type-specific licence matches selected category',
      'No unverified miracle-cure claims in service menu',
      'Trainer / clinician qualification valid on file',
    ],
  },

  other: {
    moduleId: 'MODULE_19',
    categoryId: 'other',
    label: 'Other healthcare service',
    shortLabel: 'Other',
    authority: 'Compliance Desk Manual Review',
    docs: [
      { id: 'business_reg', title: 'Business registration', required: true, acceptedMime: PDF_OR_IMG, sharedKey: 'business_reg', note: 'Auto-fetched from baseline KYC' },
      { id: 'gstin_doc', title: 'GSTIN / PAN document', required: true, acceptedMime: PDF_OR_IMG, sharedKey: 'pan', note: 'Auto-fetched from baseline KYC' },
      { id: 'aadhaar', title: 'Owner photo ID', required: true, acceptedMime: PDF_OR_IMG, sharedKey: 'aadhaar', note: 'Auto-fetched from baseline KYC' },
      { id: 'other_cert', title: 'Relevant diploma / cert / NGO reg.', required: true, acceptedMime: PDF_OR_IMG },
    ],
    profileFields: [
      { key: 'customDescription', label: 'Custom service description', kind: 'multiline', required: true, placeholder: 'Describe your healthcare service clearly' },
      { key: 'deliverables', label: 'Deliverables included', kind: 'text', placeholder: 'What does the patient receive?' },
      { key: 'pricingModel', label: 'Pricing model', kind: 'chips', required: true, options: ['Fixed', 'Hourly', 'Package'] },
      { key: 'otherServiceArea', label: 'Service area', kind: 'text', required: true, placeholder: 'Vadodara city & nearby PINs' },
      { key: 'verificationNotes', label: 'Verification notes for admin', kind: 'multiline', placeholder: 'Any extra registration or trust details' },
    ],
    adminChecklist: [
      'Service aligns with HappyHelp24 healthcare standards',
      'Supporting diploma, certificate or NGO registration checked',
      'Pricing model & deliverables clearly stated',
    ],
  },
};

export const ALL_MODULE_CONFIGS = Object.values(SERVICE_ONBOARDING_CONFIG);
