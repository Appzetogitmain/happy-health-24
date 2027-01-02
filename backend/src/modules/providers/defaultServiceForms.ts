import { ALL_SERVICE_CATEGORIES, type ServiceCategory } from '../../shared/contracts.js';
import type { ServiceFormFieldDef, ServiceFormPhaseDef } from './serviceForms.model.js';
import { getDefaultServiceDocItems } from './verification.model.js';

export type DefaultServiceFormDef = {
  category: ServiceCategory;
  title: string;
  subtitle: string;
  complianceNote: string;
  adminChecklist: string[];
  phases: ServiceFormPhaseDef[];
};

const PDF_OR_IMG = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'] as const;

const opts = (labels: string[]) =>
  labels.map(label => ({
    value: label.trim().toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, ''),
    label,
  }));

const SHARED_DOC_KEYS = new Set([
  'pan_card',
  'government_id',
  'clinic_address_proof',
  'gst_certificate',
  'business_registration',
  'bmw_authorization',
  'clinical_establishment',
]);

function sharedKycPhase(): ServiceFormPhaseDef {
  const fields: ServiceFormFieldDef[] = [
    { key: 'legal_business_name', label: 'Legal business name', type: 'text', required: true, order: 0, placeholder: 'Care Health Pvt. Ltd.', sharedKey: 'legal_business_name' },
    { key: 'owner_name', label: 'Owner / authorized signatory', type: 'text', required: true, order: 1, placeholder: 'Dr. A. Shah', sharedKey: 'owner_name' },
    { key: 'pan_number', label: 'PAN number', type: 'text', required: true, order: 2, placeholder: 'ABCDE1234F', sharedKey: 'pan_number', validation: { pattern: '^[A-Z]{5}[0-9]{4}[A-Z]$', patternMessage: 'Format: ABCDE1234F' } },
    { key: 'gst_exempt', label: 'GST-exempt clinical service', type: 'toggle', required: false, order: 3, helperText: 'Enable only for eligible healthcare services', sharedKey: 'gst_exempt' },
    { key: 'gstin', label: 'GSTIN', type: 'text', required: false, order: 4, placeholder: '24ABCDE1234F1Z5', sharedKey: 'gstin', showWhen: { fieldKey: 'gst_exempt', operator: 'neq', value: true } },
    { key: 'bank_account', label: 'Bank account number', type: 'number', required: true, order: 5, placeholder: '9–18 digits', sharedKey: 'bank_account' },
    { key: 'ifsc_code', label: 'IFSC code', type: 'text', required: true, order: 6, placeholder: 'HDFC0001234', sharedKey: 'ifsc_code', validation: { pattern: '^[A-Z]{4}0[A-Z0-9]{6}$', patternMessage: 'Format: HDFC0001234' } },
    { key: 'operational_hours', label: 'Operational hours', type: 'text', required: true, order: 7, placeholder: '9:00 am – 8:00 pm', sharedKey: 'operational_hours' },
    { key: 'service_pincodes', label: 'City / PIN codes served', type: 'text', required: true, order: 8, placeholder: '390007, 390018', sharedKey: 'service_pincodes' },
    { key: 'whatsapp_phone', label: 'Contact / WhatsApp phone', type: 'phone', required: true, order: 9, placeholder: '9825055512', sharedKey: 'whatsapp_phone' },
    { key: 'abdm_hfr_id', label: 'ABDM HFR ID (optional)', type: 'text', required: false, order: 10, placeholder: 'IN2410000123', sharedKey: 'abdm_hfr_id' },
    { key: 'abdm_hpr_id', label: 'ABDM HPR ID (optional)', type: 'text', required: false, order: 11, placeholder: '12-3456-7890-1234', sharedKey: 'abdm_hpr_id' },
  ];
  return {
    id: 'kyc',
    title: 'KYC',
    description: 'Collected once · auto-fetched across all 17 services',
    order: 0,
    kind: 'shared_kyc',
    fields,
  };
}

const SERVICE_META: Record<
  ServiceCategory,
  {
    title: string;
    subtitle: string;
    complianceNote?: string;
    adminChecklist: string[];
    extraDocControls?: ServiceFormFieldDef[];
    detailFields: Omit<ServiceFormFieldDef, 'order'>[];
  }
> = {
  doctor: {
    title: 'Doctor or specialist',
    subtitle: 'MODULE 3 · State Medical Council, NMC & ABDM HPR',
    complianceNote: 'Fees use fixed platform technology/listing fee wording per NMC rules.',
    adminChecklist: [
      'Degree certificate matches declared specialty',
      'NMC / State Medical Council registration is active',
      'Signed telemedicine undertaking acknowledged',
    ],
    detailFields: [
      { key: 'specialty', label: 'Primary specialty', type: 'text', required: true, placeholder: 'General Medicine' },
      { key: 'experience_years', label: 'Years of experience', type: 'number', required: true, placeholder: '10', validation: { min: 0, max: 70 } },
      { key: 'languages', label: 'Languages spoken', type: 'multiselect', required: false, options: opts(['English', 'Hindi', 'Gujarati', 'Marathi', 'Tamil', 'Telugu', 'Bengali', 'Kannada']) },
      { key: 'consultation_modes', label: 'Consultation modes offered', type: 'multiselect', required: true, options: opts(['Clinic OPD', 'Video', 'Audio', 'Chat', 'Home visit']) },
      { key: 'consultation_fee', label: 'Standard consultation fee (₹)', type: 'number', required: true, placeholder: '500', validation: { min: 0 } },
      { key: 'slot_schedule', label: 'Slot schedule', type: 'text', required: false, placeholder: 'Mon–Sat · 10 am–1 pm, 5–8 pm (15 min)' },
      { key: 'telemed_undertaking_ack', label: 'I comply with Telemedicine Practice Guidelines', type: 'checkbox', required: true },
    ],
  },
  pharmacy: {
    title: 'Retail pharmacy',
    subtitle: 'MODULE 4 · State Drug Control Department (FDA) & GST',
    complianceNote: 'Schedule X and narcotic medicines are strictly blocked from online sale.',
    adminChecklist: [
      'Form 20/21 retail drug licence active for store address',
      'Registered pharmacist assigned during open hours',
      'Schedule X & narcotic items blocked from online catalogue',
    ],
    detailFields: [
      { key: 'store_timings', label: 'Store timings', type: 'text', required: true, placeholder: '8:00 am – 10:30 pm' },
      { key: 'delivery_pins', label: 'Delivery PIN codes', type: 'text', required: true, placeholder: '390007, 390018' },
      { key: 'delivery_radius_km', label: 'Delivery radius (km)', type: 'number', required: false, placeholder: '6' },
      { key: 'delivery_fee', label: 'Standard delivery fee (₹)', type: 'number', required: false, placeholder: '30' },
      { key: 'generic_substitute_allowed', label: 'Allow generic substitutes (with patient consent)', type: 'toggle', required: false },
      { key: 'rx_verification_sla', label: 'Prescription verification SLA', type: 'text', required: false, placeholder: '10 minutes' },
    ],
  },
  laboratory: {
    title: 'Pathology laboratory',
    subtitle: 'MODULE 6 · CEA, SPCB BMW & NABL',
    adminChecklist: [
      'Clinical Establishment registration valid for lab site',
      'MD Pathologist authorised to sign reports',
      'Bio-Medical Waste (SPCB) authorization active',
    ],
    detailFields: [
      { key: 'test_catalogue', label: 'Core test catalogue', type: 'textarea', required: true, placeholder: 'CBC, HbA1c, Lipid Profile, Thyroid T3/T4/TSH' },
      { key: 'fasting_instructions', label: 'Default fasting instructions', type: 'text', required: false, placeholder: '10–12 hrs fasting for Lipid & FBS' },
      { key: 'home_collection_pins', label: 'Home-collection PIN codes', type: 'text', required: true, placeholder: '390007, 390018' },
      { key: 'home_collection_fee', label: 'Home collection charge (₹)', type: 'number', required: false, placeholder: '80' },
      { key: 'report_tat', label: 'Standard report TAT', type: 'text', required: true, placeholder: '8–12 hours' },
    ],
  },
  ambulance: {
    title: 'Ambulance service',
    subtitle: 'MODULE 16 · RTO (Vahan) & Local Health Dept.',
    complianceNote: 'Private service only — never surge priced and separate from govt 108/112.',
    adminChecklist: [
      'RC, fitness, permit, insurance & PUC valid on Vahan',
      'Commercial driver licence & badge verified',
      'Base + per-km rate card confirmed',
    ],
    detailFields: [
      { key: 'fleet_types', label: 'Fleet types available', type: 'multiselect', required: true, options: opts(['BLS', 'ALS / ICU', 'AC', 'Non-AC', 'Neonatal']) },
      { key: 'fleet_count', label: 'Number of vehicles', type: 'number', required: true, placeholder: '2', validation: { min: 1 } },
      { key: 'onboard_equipment', label: 'Onboard equipment', type: 'textarea', required: false, placeholder: 'Oxygen cylinder, stretcher, cardiac monitor' },
      { key: 'base_fare', label: 'Base fare (₹)', type: 'number', required: true, placeholder: '800' },
      { key: 'per_km_rate', label: 'Rate per km (₹)', type: 'number', required: true, placeholder: '25' },
      { key: 'dispatch_phone_24x7', label: '24×7 dispatch phone', type: 'phone', required: true, placeholder: '9825077665' },
    ],
  },
  wholesale: {
    title: 'Wholesale pharmacy',
    subtitle: 'MODULE 5 · State Drug Control (20B/21B) & GST',
    adminChecklist: ['Form 20B/21B active for declared warehouse', 'GSTIN verified for B2B tax invoicing', 'Cold-chain checked if applicable'],
    extraDocControls: [
      { key: 'stocks_cold_chain', label: 'Stocks insulin or vaccines (cold chain)?', type: 'dropdown', required: true, order: 0, options: opts(['No', 'Yes']) },
    ],
    detailFields: [
      { key: 'warehouse_address', label: 'Warehouse address', type: 'textarea', required: true, placeholder: 'Plot 14, GIDC Makarpura, Vadodara' },
      { key: 'moq', label: 'Minimum order value (MOQ ₹)', type: 'number', required: true, placeholder: '10000' },
      { key: 'bulk_price_tiers', label: 'Bulk price tiers', type: 'textarea', required: false, placeholder: '₹10k+: 5% off · ₹50k+: 10% off' },
      { key: 'credit_terms', label: 'Credit terms', type: 'text', required: false, placeholder: '15 days for verified clinics' },
      { key: 'b2b_districts', label: 'B2B PIN codes / districts served', type: 'text', required: true, placeholder: 'Vadodara, Anand, Bharuch' },
    ],
  },
  radiology: {
    title: 'Radiology & imaging',
    subtitle: 'MODULE 7 · AERB (e-LORA) & District PCPNDT',
    adminChecklist: ['AERB safety licence active', 'PCPNDT valid when Ultrasound is offered', 'MD Radiologist registration verified'],
    extraDocControls: [
      { key: 'offers_ultrasound', label: 'Offers Ultrasound (USG)?', type: 'dropdown', required: true, order: 0, options: opts(['No', 'Yes']) },
    ],
    detailFields: [
      { key: 'scan_types', label: 'Scan types offered', type: 'multiselect', required: true, options: opts(['X-Ray', 'Ultrasound', 'CT Scan', 'MRI', 'Mammography', 'ECG']) },
      { key: 'machine_specs', label: 'Machine specs', type: 'textarea', required: false, placeholder: '1.5T MRI, 64-slice CT, Digital DR X-ray' },
      { key: 'prep_instructions', label: 'Patient prep instructions', type: 'text', required: false, placeholder: 'Full bladder for pelvic USG' },
      { key: 'dicom_report_tat', label: 'DICOM / PDF report TAT', type: 'text', required: true, placeholder: '4–6 hours' },
    ],
  },
  blood: {
    title: 'Blood bank',
    subtitle: 'MODULE 8 · CDSCO / State FDA (Form 28-C/28-E)',
    adminChecklist: ['Form 28-C/28-E licence active', 'Transfusion specialist on file', '24×7 emergency desk reachable'],
    detailFields: [
      { key: 'components_stocked', label: 'Components stocked', type: 'multiselect', required: true, options: opts(['Whole Blood', 'PRBC', 'Platelets (RDP/SDP)', 'FFP Plasma', 'Cryo']) },
      { key: 'opening_stock_summary', label: 'Opening stock by blood group', type: 'textarea', required: false, placeholder: 'O+: 18, A+: 12, B+: 15, AB+: 6' },
      { key: 'cross_match_charges', label: 'Cross-match & processing charges (₹)', type: 'number', required: true, placeholder: '1450' },
      { key: 'bb_emergency_phone', label: '24×7 emergency desk phone', type: 'phone', required: true, placeholder: '9825011008' },
    ],
  },
  ivf: {
    title: 'IVF & fertility',
    subtitle: 'MODULE 9 · ART Act 2021 Registry & PCPNDT',
    adminChecklist: ['ART Act 2021 & PCPNDT active', 'Lead gynecologist & embryologist verified', 'No guaranteed-pregnancy claims'],
    detailFields: [
      { key: 'art_packages', label: 'Packages offered', type: 'multiselect', required: true, options: opts(['IUI', 'IVF', 'ICSI', 'Egg Freezing', 'Embryo Freezing']) },
      { key: 'success_disclosure_ack', label: 'Success-rate disclosure complies with ART Act', type: 'checkbox', required: true },
      { key: 'counseling_emi', label: 'Counseling & EMI options', type: 'text', required: false, placeholder: 'Free first counseling' },
      { key: 'lab_tie_ups', label: 'Partner lab / donor bank tie-ups', type: 'text', required: false },
    ],
  },
  oxygen: {
    title: 'Oxygen supply',
    subtitle: 'MODULE 10 · PESO & State Drug Control',
    adminChecklist: ['PESO licence verified if cylinders stored', 'Medical gas drug licence valid', 'Deposit & refill rates disclosed'],
    extraDocControls: [
      { key: 'stores_cylinders', label: 'Stores compressed gas cylinders on site?', type: 'dropdown', required: true, order: 0, options: opts(['No', 'Yes']) },
    ],
    detailFields: [
      { key: 'cylinder_sizes', label: 'Cylinders & concentrators', type: 'multiselect', required: true, options: opts(['B-type (10L)', 'D-type (46.7L)', '5L Concentrator', '10L Concentrator', 'Refill']) },
      { key: 'buy_rent_rates', label: 'Buy / rent rates', type: 'text', required: true, placeholder: 'Rent ₹450/day · Refill ₹600' },
      { key: 'security_deposit', label: 'Refundable security deposit (₹)', type: 'number', required: false, placeholder: '5000' },
      { key: 'refill_tat', label: 'Refill / delivery TAT', type: 'text', required: true, placeholder: 'Within 90 minutes' },
      { key: 'oxy_24x7', label: '24×7 emergency coverage', type: 'toggle', required: false },
    ],
  },
  nursing: {
    title: 'Nursing & caretakers',
    subtitle: 'MODULE 11 · State Nursing Council & Labour Reg.',
    adminChecklist: ['GNM / B.Sc. registrations active', 'Police verification checked for staff', 'Replacement SLA confirmed'],
    detailFields: [
      { key: 'shift_options', label: 'Shift options', type: 'multiselect', required: true, options: opts(['Visit', '12-hr shift', '24-hr shift', 'Live-in']) },
      { key: 'skill_tiers', label: 'Skill tiers offered', type: 'multiselect', required: false, options: opts(['Attendant', 'GNM Nurse', 'B.Sc. Nurse', 'Home ICU Nurse', 'Elder care']) },
      { key: 'nursing_rate_card', label: 'Hourly / daily / monthly rate card', type: 'textarea', required: true, placeholder: 'Attendant ₹800/12hr · Nurse ₹1,400/12hr' },
      { key: 'replacement_policy', label: 'Replacement policy', type: 'text', required: false, placeholder: 'Backup staff within 4 hours' },
    ],
  },
  rehab: {
    title: 'Rehabilitation & physio',
    subtitle: 'MODULE 12 · State Physiotherapy Council & CEA',
    adminChecklist: ['BPT / MPT & council reg. verified', 'Clinic registration valid', 'Home-visit vs clinic fees confirmed'],
    detailFields: [
      { key: 'conditions_treated', label: 'Conditions treated', type: 'multiselect', required: true, options: opts(['Back / Neck Pain', 'Stroke Recovery', 'Post-Surgery', 'Sports Injury', 'Pediatric', 'Speech']) },
      { key: 'clinic_fee', label: 'Clinic session fee (₹)', type: 'number', required: true, placeholder: '500' },
      { key: 'home_visit_fee', label: 'Home-visit fee (₹)', type: 'number', required: false, placeholder: '850' },
      { key: 'session_duration', label: 'Session duration', type: 'text', required: false, placeholder: '45–60 minutes' },
    ],
  },
  hospital: {
    title: 'Hospitals & packages',
    subtitle: 'MODULE 13 · CEA, Fire Dept., SPCB & NABH',
    adminChecklist: ['CEA, Fire NOC & BMW authorization active', 'Medical superintendent verified', 'ABDM HFR ID matched'],
    detailFields: [
      { key: 'departments', label: 'Key departments', type: 'multiselect', required: true, options: opts(['Emergency', 'Cardiology', 'Ortho', 'Maternity', 'ICU', 'Pediatrics', 'Neuro', 'Oncology']) },
      { key: 'live_beds', label: 'Bed types & counts', type: 'textarea', required: true, placeholder: 'General 40 · Semi-Pvt 18 · ICU 12' },
      { key: 'hosp_emergency_desk', label: 'Emergency desk phone', type: 'phone', required: true, placeholder: '02652330108' },
      { key: 'surgery_packages', label: 'Major surgery packages', type: 'textarea', required: false },
      { key: 'tpa_tie_ups', label: 'TPA / insurance tie-ups', type: 'text', required: false },
    ],
  },
  mediclaim: {
    title: 'Mediclaim & insurance',
    subtitle: 'MODULE 14 · IRDAI Regulatory Portal',
    adminChecklist: ['IRDAI licence active', 'Insurer appointment letters on file', 'No misleading payout guarantees'],
    detailFields: [
      { key: 'partner_insurers', label: 'Partner insurers', type: 'text', required: true, placeholder: 'Star Health, Care, Niva Bupa' },
      { key: 'policy_types', label: 'Product types', type: 'multiselect', required: true, options: opts(['Individual', 'Family Floater', 'Senior Citizen', 'Top-Up', 'Critical Illness']) },
      { key: 'cashless_desk_contact', label: 'Cashless desk contact', type: 'phone', required: true, placeholder: '9825033014' },
      { key: 'claim_assist_sla', label: 'Claim-assistance SLA', type: 'text', required: false, placeholder: 'Response within 30 minutes' },
    ],
  },
  equipment: {
    title: 'Equipment & resale',
    subtitle: 'MODULE 15 · GST, Trade Licensing & Biomedical QA',
    adminChecklist: ['Trade licence & GSTIN active', 'Calibration SOP signed', 'Condition tags clearly separated'],
    detailFields: [
      { key: 'equip_categories', label: 'Equipment categories', type: 'multiselect', required: true, options: opts(['ICU Bed', 'Wheelchair', 'BiPAP / CPAP', 'Patient Monitor', 'Suction', 'Walker']) },
      { key: 'condition_tags', label: 'Condition / plan tags', type: 'multiselect', required: false, options: opts(['New', 'Refurbished', 'Rental', 'Resale']) },
      { key: 'eq_deposit', label: 'Security deposit (₹)', type: 'number', required: false, placeholder: '3000' },
      { key: 'eq_warranty', label: 'Warranty / replacement terms', type: 'text', required: false },
    ],
  },
  hearse: {
    title: 'Hearse van (Shavvahini)',
    subtitle: 'MODULE 17 · RTO (Vahan) & Municipal / Trust Reg.',
    adminChecklist: ['Vehicle RC distinct from emergency ambulance', 'Permit, insurance & DL active', 'Fixed local & per-km rates confirmed'],
    detailFields: [
      { key: 'hearse_type', label: 'Vehicle type', type: 'multiselect', required: true, options: opts(['Standard', 'AC', 'Freezer-box']) },
      { key: 'hearse_dispatch_24x7', label: '24×7 dispatch phone', type: 'phone', required: true, placeholder: '9825011217' },
      { key: 'hearse_local_rate', label: 'Fixed local rate (₹)', type: 'number', required: true, placeholder: '1800' },
      { key: 'hearse_outstation_rate', label: 'Per-km outstation rate (₹/km)', type: 'number', required: true, placeholder: '22' },
    ],
  },
  therapies: {
    title: 'Therapies, wellness & gym',
    subtitle: 'MODULE 18 · AYUSH, CEA or Municipal Trade Body',
    adminChecklist: ['Sub-type licence matches selection', 'No miracle-cure claims', 'Practitioner qualification valid'],
    extraDocControls: [
      { key: 'wellness_subtype', label: 'Wellness sub-type', type: 'dropdown', required: true, order: 0, options: opts(['Ayurveda', 'Dental', 'Eye care', 'Dialysis', 'Optician', 'Gym / Fitness']) },
    ],
    detailFields: [
      { key: 'service_menu', label: 'Service menu', type: 'textarea', required: true, placeholder: 'Abhyanga massage, scaling, eye check, monthly pass' },
      { key: 'session_pricing', label: 'Session / pass pricing', type: 'text', required: true, placeholder: '₹800/session · ₹1,999/month pass' },
      { key: 'facilities', label: 'Facilities list', type: 'text', required: false },
      { key: 'doctor_available', label: 'Qualified doctor on site', type: 'toggle', required: false },
    ],
  },
  other: {
    title: 'Other healthcare service',
    subtitle: 'MODULE 19 · Compliance Desk Manual Review',
    adminChecklist: ['Service aligns with HappyHealth24 standards', 'Supporting credentials verified', 'Pricing model clearly stated'],
    detailFields: [
      { key: 'custom_description', label: 'Custom service description', type: 'textarea', required: true, placeholder: 'Describe your healthcare service clearly' },
      { key: 'deliverables', label: 'Deliverables included', type: 'text', required: false },
      { key: 'pricing_model', label: 'Pricing model', type: 'dropdown', required: true, options: opts(['Fixed', 'Hourly', 'Package']) },
      { key: 'other_service_area', label: 'Service area', type: 'text', required: true, placeholder: 'Vadodara city & nearby PINs' },
    ],
  },
};

export function getDefaultServiceForm(category: ServiceCategory): DefaultServiceFormDef {
  const meta = SERVICE_META[category];
  const baseDocs = getDefaultServiceDocItems(category);
  const extraControls = meta.extraDocControls ?? [];

  const docFields: ServiceFormFieldDef[] = [
    ...extraControls,
    ...baseDocs.map((doc, idx) => {
      const showWhen =
        category === 'radiology' && doc.key === 'pcpndt_registration'
          ? { fieldKey: 'offers_ultrasound', operator: 'eq' as const, value: 'yes' }
          : category === 'oxygen' && doc.key === 'peso_storage_license'
            ? { fieldKey: 'stores_cylinders', operator: 'eq' as const, value: 'yes' }
            : undefined;
      return {
        key: doc.key,
        label: doc.label,
        type: 'document_card' as const,
        // Conditional licences become mandatory whenever their trigger condition is active.
        required: showWhen ? true : doc.required,
        order: extraControls.length + idx,
        helperText: doc.description || '',
        sharedKey: SHARED_DOC_KEYS.has(doc.key) ? doc.key : null,
        fileConfig: {
          acceptedMime: [...PDF_OR_IMG],
          maxSizeMb: 10,
          allowCamera: true,
          allowGallery: true,
          requiresDocNumber: doc.requiresNumber,
          requiresExpiry: doc.requiresExpiry,
        },
        ...(showWhen ? { showWhen } : {}),
      };
    }),
  ];

  const detailsPhase: ServiceFormPhaseDef = {
    id: 'details',
    title: 'Details',
    description: 'Service-specific configuration & verification details',
    order: 2,
    kind: 'custom',
    fields: meta.detailFields.map((f, idx) => ({ ...f, order: idx })),
  };

  return {
    category,
    title: meta.title,
    subtitle: meta.subtitle,
    complianceNote: meta.complianceNote ?? '',
    adminChecklist: meta.adminChecklist,
    phases: [
      sharedKycPhase(),
      {
        id: 'docs',
        title: 'Docs',
        description: 'Required licences & documents',
        order: 1,
        kind: 'custom',
        fields: docFields,
      },
      detailsPhase,
    ],
  };
}

export function getAllDefaultServiceForms(): DefaultServiceFormDef[] {
  return ALL_SERVICE_CATEGORIES.map(c => getDefaultServiceForm(c));
}
