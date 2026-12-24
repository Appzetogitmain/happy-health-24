import type { Job, Step } from './types';

export const doctorVisit = (job: Job): Step[] => [
  { kind: 'go', title: 'Go to the patient', address: job.to },
  { kind: 'otp', title: 'Visit start code from the patient', code: '2958' },
  { kind: 'vitals', title: 'Vitals' },
  { kind: 'photo', title: 'Signed prescription' },
  { kind: 'otp', title: 'Visit end code from the patient', code: '1472' },
];
