import type { ServiceImageName } from '@shared/images';
import type { DocSpec } from '@core/rules';
import { ambulanceTrip } from './ambulance-trip';
import { doctorVisit } from './doctor-visit';
import { labCollection } from './lab-collection';
import { pharmacyDelivery } from './pharmacy-delivery';
import type { Job, JobType, RiderRole, Step } from './types';

export const jobTypes: Record<JobType, { title: string; image: ServiceImageName; steps: (job: Job) => Step[] }> = {
  'pharmacy-delivery': { title: 'Medicine delivery', image: 'medicines', steps: pharmacyDelivery },
  'lab-collection': { title: 'Sample collection', image: 'lab', steps: labCollection },
  'doctor-visit': { title: 'Home visit', image: 'homevisit', steps: doctorVisit },
  'ambulance-trip': { title: 'Ambulance trip', image: 'ambulance', steps: ambulanceTrip },
};

const doc = (id: string, title: string, expires = true): DocSpec => ({ id, title, expires });
const police = doc('police', 'Police verification certificate');
const vehicle = [doc('rc', 'Vehicle RC'), doc('insurance', 'Vehicle insurance'), doc('puc', 'PUC certificate')];

const job = (id: string, type: JobType, person: string, from: string, to: string, note: string, fee: number, cod = 0): Job => ({
  id, type, person, from, to, note, fee, cod, status: 'offered', step: 0, proofs: {},
});

type Role = { title: string; docs: DocSpec[]; vehicles: string[]; jobs: Job[] };

export const roles: Record<RiderRole, Role> = {
  delivery: {
    title: 'Medicine delivery rider',
    docs: [doc('dl', 'Driving licence'), ...vehicle, police],
    vehicles: ['GJ-06-CD-5521', 'GJ-06-KL-9014'],
    jobs: [
      job('J501', 'pharmacy-delivery', 'MAHESH PATEL', 'Shree Medical Store, Alkapuri, Vadodara', '12 Akota Garden Road, Vadodara', '2.1 km. Sealed pack', 45, 640),
      job('J502', 'pharmacy-delivery', 'PRIYA MEHTA', 'Shree Medical Store, Alkapuri, Vadodara', '4 Race Course Circle, Vadodara', '1.4 km. Keep cold: insulin', 40),
    ],
  },
  phlebotomist: {
    title: 'Phlebotomist',
    docs: [doc('certificate', 'Lab technician certificate', false), police],
    vehicles: [],
    jobs: [job('J601', 'lab-collection', 'RAMESH SHAH, 62', 'City Path Lab, Sayajigunj, Vadodara', '7 Fatehgunj Main Road, Vadodara', 'HbA1c and lipid profile. Fasting', 120)],
  },
  doctor: {
    title: 'Home visit doctor',
    docs: [doc('council', 'Medical council registration'), police],
    vehicles: [],
    jobs: [job('J701', 'doctor-visit', 'KANTABEN JOSHI, 78', '', '21 Karelibaug Society, Vadodara', 'Knee pain. Two reports shared', 900)],
  },
  driver: {
    title: 'Ambulance driver',
    docs: [doc('dl', 'Commercial driving licence'), ...vehicle, police],
    vehicles: ['GJ-06-AB-1234'],
    jobs: [job('J801', 'ambulance-trip', 'BHARAT DESAI, 70', 'Manjalpur, Vadodara', 'SSG Hospital, Vadodara', 'AC ambulance. Oxygen needed', 450, 1275)],
  },
};
