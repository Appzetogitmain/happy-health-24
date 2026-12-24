import type { Job, Step } from './types';

export const pharmacyDelivery = (job: Job): Step[] => [
  { kind: 'go', title: 'Go to the pharmacy', address: job.from },
  { kind: 'otp', title: 'Pickup code from the pharmacy', code: '6104' },
  { kind: 'go', title: 'Go to the customer', address: job.to },
  ...(job.cod ? [{ kind: 'cash', title: 'Collect cash', amount: job.cod } as const] : []),
  { kind: 'otp', title: 'Delivery code from the customer', code: '8256' },
];
