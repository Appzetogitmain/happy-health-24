/** Who may take a job and what finishing a step does. No React here, so it can be tested alone. */
import { blocked, inr, isoDay, type Doc } from '@core/rules';
import { jobTypes, roles } from '../../job-types/registry';
import type { Job, RiderRole } from '../../job-types/types';

/** Sample limit. The real one is an Admin setting. */
export const CASH_LIMIT = 5000;

export type Duty = { role?: RiderRole; docs: Record<string, Doc>; jobs: Job[]; cash: number };

export const isBlocked = (s: Duty, today = isoDay()) => !!s.role && blocked(roles[s.role].docs, s.docs, today);

/** Why this job cannot be accepted now, or nothing. */
export function refusal(s: Duty, job: Job, today = isoDay()): string | undefined {
  if (isBlocked(s, today)) return 'A document is missing or expired.';
  if (s.jobs.some(j => j.status === 'active')) return 'Finish your current job first.';
  if (job.cod && s.cash + job.cod > CASH_LIMIT) return `Settle your cash first. The limit is ${inr(CASH_LIMIT)}.`;
  return undefined;
}

export const stepOf = (job: Job) => (job.status === 'active' ? jobTypes[job.type].steps(job)[job.step] : undefined);

/** Records the current step. Cash is added at the moment it is collected. */
export function advance(s: Duty, id: string, proof: string): Pick<Duty, 'jobs' | 'cash'> {
  let cash = s.cash;
  const jobs = s.jobs.map(job => {
    const step = job.id === id ? stepOf(job) : undefined;
    if (!step) return job;
    if (step.kind === 'cash') cash += step.amount;
    const next = job.step + 1;
    const done = next === jobTypes[job.type].steps(job).length;
    return { ...job, step: next, status: done ? ('done' as const) : ('active' as const), proofs: { ...job.proofs, [step.title]: proof } };
  });
  return { jobs, cash };
}
