import type { Job, Step } from './types';

export const oxygenDelivery = (job: Job): Step[] => [
  { kind: 'go', title: 'Go to the oxygen depot', address: job.from },
  { kind: 'checklist', title: 'Cylinder safety check', items: ['Pressure gauge above 150 bar', 'Valve seal intact', 'Flowmeter & wrench packed'] },
  { kind: 'otp', title: 'Dispatch code from the depot', code: '4120' },
  { kind: 'go', title: 'Go to the patient', address: job.to },
  { kind: 'checklist', title: 'Setup & safety briefing', items: ['Regulator fitted without leaks', 'No-smoking safety explained to family'] },
  ...(job.cod ? [{ kind: 'cash', title: 'Collect cash', amount: job.cod } as const] : []),
  { kind: 'otp', title: 'Handover code from the family', code: '7391' },
];

export const nursingCare = (job: Job): Step[] => [
  { kind: 'go', title: 'Go to the patient', address: job.to },
  { kind: 'otp', title: 'Shift start code from the patient', code: '3842' },
  { kind: 'vitals', title: 'Baseline vitals' },
  { kind: 'checklist', title: 'Care checklist', items: ['Medication & dressing verified', 'Sterile gloves & consumables used', 'Care log updated for family'] },
  { kind: 'photo', title: 'Care log sheet photo' },
  { kind: 'otp', title: 'Shift end code from the patient', code: '6419' },
];

export const rehabTherapy = (job: Job): Step[] => [
  { kind: 'go', title: 'Go to the patient', address: job.to },
  { kind: 'otp', title: 'Session start code from the patient', code: '5190' },
  { kind: 'checklist', title: 'Therapy assessment', items: ['Pain scale & mobility checked', 'Guided exercises completed', 'Home exercise plan shared'] },
  { kind: 'otp', title: 'Session end code from the patient', code: '8824' },
];

export const equipmentDelivery = (job: Job): Step[] => [
  { kind: 'go', title: 'Go to the equipment hub', address: job.from },
  { kind: 'otp', title: 'Pickup code from the hub', code: '2264' },
  { kind: 'go', title: 'Go to the patient', address: job.to },
  { kind: 'checklist', title: 'Installation & demo', items: ['Device sanitized & tested', 'Power & backup check passed', 'Family trained on operation'] },
  { kind: 'photo', title: 'Installed equipment photo' },
  ...(job.cod ? [{ kind: 'cash', title: 'Collect cash', amount: job.cod } as const] : []),
  { kind: 'otp', title: 'Delivery code from the customer', code: '9513' },
];

export const hearseVan = (job: Job): Step[] => [
  { kind: 'go', title: 'Go to the pickup point', address: job.from },
  { kind: 'checklist', title: 'Vehicle readiness', items: ['Freezer box temperature verified', 'Floral & hygiene prep complete'] },
  { kind: 'otp', title: 'Handover code from the family', code: '1937' },
  { kind: 'go', title: 'Drive to the destination', address: job.to },
  ...(job.cod ? [{ kind: 'cash', title: 'Collect cash', amount: job.cod } as const] : []),
  { kind: 'otp', title: 'Completion code from the family', code: '4085' },
];

export const holisticTherapy = (job: Job): Step[] => [
  { kind: 'go', title: 'Go to the client', address: job.to },
  { kind: 'otp', title: 'Session start code from the client', code: '6731' },
  { kind: 'checklist', title: 'Holistic session checklist', items: ['Health history & contraindications reviewed', 'Therapy session completed', 'Post-session wellness guidance shared'] },
  { kind: 'otp', title: 'Session end code from the client', code: '2489' },
];

export const otherDoorstep = (job: Job): Step[] => [
  { kind: 'go', title: 'Go to the pickup or service point', address: job.from || job.to },
  { kind: 'otp', title: 'Arrival code', code: '5512' },
  { kind: 'checklist', title: 'Service verification', items: ['Service instructions confirmed', 'Hygiene & ID verification done'] },
  ...(job.cod ? [{ kind: 'cash', title: 'Collect cash', amount: job.cod } as const] : []),
  { kind: 'otp', title: 'Completion code', code: '7740' },
];
