import type { Job, Step } from './types';

export const ambulanceTrip = (job: Job): Step[] => [
  { kind: 'go', title: 'Go to the pickup point', address: job.from },
  { kind: 'otp', title: 'Boarding code from the family', code: '9042' },
  { kind: 'go', title: 'Drive to the destination', address: job.to },
  ...(job.cod ? [{ kind: 'cash', title: 'Collect cash', amount: job.cod } as const] : []),
  { kind: 'otp', title: 'Drop code from the family', code: '6630' },
];
