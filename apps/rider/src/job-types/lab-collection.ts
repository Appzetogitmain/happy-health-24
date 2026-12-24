import type { Job, Step } from './types';

export const labCollection = (job: Job): Step[] => [
  { kind: 'go', title: 'Go to the patient', address: job.to },
  { kind: 'otp', title: 'Arrival code from the patient', code: '5573' },
  { kind: 'checklist', title: 'Before you draw', items: ['Name and age match the patient', 'Fasting instructions followed', 'Sealed needle opened in front of patient'] },
  { kind: 'barcode', title: 'Sample barcodes', count: 2 },
  { kind: 'checklist', title: 'Cold chain', items: ['Samples are in the cold box'] },
  { kind: 'go', title: 'Go to the laboratory', address: job.from },
  { kind: 'otp', title: 'Drop-off code from the laboratory', code: '3318' },
];
