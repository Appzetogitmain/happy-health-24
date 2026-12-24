import { isoDay } from '../utils/format';

/**
 * Child vaccination, birth to 16 years, worked out from the date of birth (User SOW, Module 3).
 * Based on the usual IAP and national (UIP) ages. A doctor must review it before release.
 */
type Age = { weeks?: number; months?: number };
export const chart: { age: string; at: Age; doses: string[] }[] = [
  { age: 'Birth', at: {}, doses: ['BCG', 'Polio (OPV), birth dose', 'Hepatitis B, dose 1'] },
  {
    age: '6 weeks',
    at: { weeks: 6 },
    doses: ['DTP, dose 1', 'Polio (IPV), dose 1', 'Hib, dose 1', 'Hepatitis B, dose 2', 'Rotavirus, dose 1', 'Pneumococcal, dose 1'],
  },
  {
    age: '10 weeks',
    at: { weeks: 10 },
    doses: ['DTP, dose 2', 'Polio (IPV), dose 2', 'Hib, dose 2', 'Hepatitis B, dose 3', 'Rotavirus, dose 2', 'Pneumococcal, dose 2'],
  },
  {
    age: '14 weeks',
    at: { weeks: 14 },
    doses: ['DTP, dose 3', 'Polio (IPV), dose 3', 'Hib, dose 3', 'Hepatitis B, dose 4', 'Rotavirus, dose 3', 'Pneumococcal, dose 3'],
  },
  { age: '6 months', at: { months: 6 }, doses: ['Influenza, dose 1', 'Typhoid'] },
  { age: '7 months', at: { months: 7 }, doses: ['Influenza, dose 2'] },
  { age: '9 months', at: { months: 9 }, doses: ['MMR, dose 1'] },
  { age: '12 months', at: { months: 12 }, doses: ['Hepatitis A, dose 1'] },
  { age: '15 months', at: { months: 15 }, doses: ['MMR, dose 2', 'Varicella, dose 1', 'Pneumococcal booster'] },
  {
    age: '18 months',
    at: { months: 18 },
    doses: ['DTP booster 1', 'Polio booster 1', 'Hib booster', 'Hepatitis A, dose 2', 'Varicella, dose 2'],
  },
  { age: '5 years', at: { months: 60 }, doses: ['DTP booster 2', 'Polio booster 2', 'MMR, dose 3'] },
  { age: '10 years', at: { months: 120 }, doses: ['Tdap', 'HPV, dose 1', 'HPV, dose 2'] },
  { age: '16 years', at: { months: 192 }, doses: ['Td'] },
];
export const allDoses = chart.reduce((n, c) => n + c.doses.length, 0);

/** YYYY-MM-DD when an age is reached. 31 January plus one month is the last day of February. */
export function dueOn(dob: string, { weeks = 0, months = 0 }: Age): string {
  const [y, m, d] = dob.split('-').map(Number) as [number, number, number];
  const last = new Date(y, m - 1 + months + 1, 0).getDate();
  return isoDay(weeks * 7, new Date(y, m - 1 + months, Math.min(d, last)));
}
export const doseKey = (age: string, dose: string) => `${age}|${dose}`;
export type Child = { id: string; name: string; dob: string; done: string[] };

/** The earliest visit that still has a dose to give. */
export const nextVisit = (c: Child) => chart.find(v => v.doses.some(d => !c.done.includes(doseKey(v.age, d))));
/** Everything due before this day, used to fill the sample child. */
export const dosesBefore = (dob: string, day: string) =>
  chart.filter(v => dueOn(dob, v.at) < day).flatMap(v => v.doses.map(d => doseKey(v.age, d)));
