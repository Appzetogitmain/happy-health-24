import type { ServiceImageName } from '@shared/images';
import type { DocSpec } from '@core/rules';
import {
  equipmentDelivery,
  hearseVan,
  holisticTherapy,
  nursingCare,
  otherDoorstep,
  oxygenDelivery,
  rehabTherapy,
} from './additional-categories';
import { ambulanceTrip } from './ambulance-trip';
import { doctorVisit } from './doctor-visit';
import { labCollection } from './lab-collection';
import { pharmacyDelivery } from './pharmacy-delivery';
import type { Job, JobType, RiderRole, Step } from './types';

export const jobTypes: Record<JobType, { title: string; image: ServiceImageName; badge: string; steps: (job: Job) => Step[] }> = {
  'pharmacy-delivery': { title: 'Pharmacy Delivery', image: 'medicines', badge: 'Pharmacy', steps: pharmacyDelivery },
  'lab-collection': { title: 'Lab Sample Collection', image: 'lab', badge: 'Lab', steps: labCollection },
  'oxygen-delivery': { title: 'Oxygen Cylinder Delivery', image: 'inhaler', badge: 'Oxygen', steps: oxygenDelivery },
  'doctor-visit': { title: 'Doctor Home Visit', image: 'homevisit', badge: 'Doctor', steps: doctorVisit },
  'nursing-care': { title: 'Nursing & Home Care', image: 'syringe', badge: 'Nursing', steps: nursingCare },
  'rehab-therapy': { title: 'Rehabilitation Therapy', image: 'bone', badge: 'Rehab', steps: rehabTherapy },
  'equipment-delivery': { title: 'Medical Equipment Delivery', image: 'monitor', badge: 'Equipment', steps: equipmentDelivery },
  'ambulance-trip': { title: 'Private Ambulance', image: 'ambulance', badge: 'Ambulance', steps: ambulanceTrip },
  'hearse-van': { title: 'Subvahini / Hearse Van', image: 'shield', badge: 'Subvahini', steps: hearseVan },
  'holistic-therapy': { title: 'Alternative & Holistic Therapy', image: 'heart', badge: 'Holistic', steps: holisticTherapy },
  'other-doorstep': { title: 'Other Doorstep Service', image: 'package', badge: 'Doorstep', steps: otherDoorstep },
};

const doc = (id: string, title: string, expires = true): DocSpec => ({ id, title, expires });
const police = doc('police', 'Police verification certificate');
const vehicle = [doc('rc', 'Vehicle RC'), doc('insurance', 'Vehicle insurance'), doc('puc', 'PUC certificate')];

const job = (
  id: string,
  type: JobType,
  person: string,
  from: string,
  to: string,
  note: string,
  fee: number,
  cod = 0,
  extra?: Partial<Pick<Job, 'distanceKm' | 'etaMins' | 'phone' | 'incentive'>>,
): Job => ({
  id,
  type,
  person,
  from,
  to,
  note,
  fee,
  cod,
  status: 'offered',
  step: 0,
  proofs: {},
  distanceKm: extra?.distanceKm ?? 2.4,
  etaMins: extra?.etaMins ?? 10,
  phone: extra?.phone ?? '+91 98250 11223',
  incentive: extra?.incentive ?? 25,
});

type Role = { title: string; docs: DocSpec[]; vehicles: string[]; jobs: Job[] };

export const roles: Record<RiderRole, Role> = {
  delivery: {
    title: 'Medicine & Doorstep Delivery Rider',
    docs: [doc('dl', 'Driving licence'), ...vehicle, police],
    vehicles: ['GJ-06-CD-5521', 'GJ-06-KL-9014'],
    jobs: [
      job('J501', 'pharmacy-delivery', 'MAHESH PATEL', 'Shree Medical Store, Alkapuri, Vadodara', '12 Akota Garden Road, Vadodara', '2.1 km · Sealed pack', 45, 640, { distanceKm: 2.1, etaMins: 8, phone: '+91 98250 44110', incentive: 15 }),
      job('J502', 'pharmacy-delivery', 'PRIYA MEHTA', 'Shree Medical Store, Alkapuri, Vadodara', '4 Race Course Circle, Vadodara', '1.4 km · Keep cold: insulin', 40, 0, { distanceKm: 1.4, etaMins: 6, phone: '+91 98250 77812', incentive: 10 }),
      job('J503', 'other-doorstep', 'ANIL DESHMUKH', 'Happy Health Hub, Sayajigunj, Vadodara', '18 Gotri Road, Vadodara', '3.5 km · Wellness & home kit', 65, 0, { distanceKm: 3.5, etaMins: 14, phone: '+91 98250 99321', incentive: 20 }),
    ],
  },
  phlebotomist: {
    title: 'Phlebotomist (Lab Sample Collection)',
    docs: [doc('certificate', 'Lab technician certificate', false), police],
    vehicles: [],
    jobs: [
      job('J601', 'lab-collection', 'RAMESH SHAH, 62', 'City Path Lab, Sayajigunj, Vadodara', '7 Fatehgunj Main Road, Vadodara', 'HbA1c and lipid profile · Fasting', 120, 0, { distanceKm: 3.2, etaMins: 12, phone: '+91 98260 12345', incentive: 30 }),
      job('J602', 'lab-collection', 'SEEMA KULKARNI, 45', 'City Path Lab, Sayajigunj, Vadodara', '22 Karelibaug, Vadodara', 'Thyroid & CBC · Morning slot', 110, 450, { distanceKm: 2.8, etaMins: 11, phone: '+91 98250 33219', incentive: 25 }),
    ],
  },
  doctor: {
    title: 'Home Visit Doctor',
    docs: [doc('council', 'Medical council registration'), police],
    vehicles: [],
    jobs: [
      job('J701', 'doctor-visit', 'KANTABEN JOSHI, 78', '', '21 Karelibaug Society, Vadodara', 'Knee pain · Two reports shared', 900, 0, { distanceKm: 4.1, etaMins: 15, phone: '+91 98250 88210', incentive: 100 }),
    ],
  },
  driver: {
    title: 'Private Ambulance Driver',
    docs: [doc('dl', 'Commercial driving licence'), ...vehicle, police],
    vehicles: ['GJ-06-AB-1234'],
    jobs: [
      job('J801', 'ambulance-trip', 'BHARAT DESAI, 70', 'Manjalpur, Vadodara', 'SSG Hospital, Vadodara', 'AC ambulance · Oxygen needed', 450, 1275, { distanceKm: 6.4, etaMins: 18, phone: '+91 98250 55400', incentive: 75 }),
    ],
  },
  oxygen: {
    title: 'Oxygen Cylinder Delivery Rider',
    docs: [doc('dl', 'Commercial driving licence'), ...vehicle, police],
    vehicles: ['GJ-06-OX-4410'],
    jobs: [
      job('J901', 'oxygen-delivery', 'HARISH VYAS, 68', 'Prana Oxygen Depot, Makarpura, Vadodara', '14 Pratap Nagar, Vadodara', '10L B-type cylinder + flowmeter', 220, 800, { distanceKm: 4.8, etaMins: 16, phone: '+91 98250 66102', incentive: 40 }),
    ],
  },
  nurse: {
    title: 'Nursing & Home Care Specialist',
    docs: [doc('nursing', 'Nursing council registration'), police],
    vehicles: [],
    jobs: [
      job('J911', 'nursing-care', 'SAVITABEN PATEL, 74', '', '9 Alkapuri Society, Vadodara', 'Post-op dressing & IV check', 480, 0, { distanceKm: 2.9, etaMins: 12, phone: '+91 98250 71204', incentive: 50 }),
    ],
  },
  therapist: {
    title: 'Rehab & Holistic Therapist',
    docs: [doc('therapy', 'Physiotherapy / Therapy certificate', false), police],
    vehicles: [],
    jobs: [
      job('J921', 'rehab-therapy', 'VIKRAM RATHOD, 54', '', '31 Vasna Road, Vadodara', 'Post-stroke physiotherapy session', 520, 0, { distanceKm: 3.7, etaMins: 14, phone: '+91 98250 83190', incentive: 50 }),
      job('J922', 'holistic-therapy', 'MEENA SHARMA, 49', '', '15 Sama-Savli Road, Vadodara', 'Ayurvedic acupressure & mobility', 460, 0, { distanceKm: 5.0, etaMins: 18, phone: '+91 98250 94011', incentive: 40 }),
    ],
  },
  equipment: {
    title: 'Medical Equipment Delivery Technician',
    docs: [doc('dl', 'Driving licence'), ...vehicle, police],
    vehicles: ['GJ-06-EQ-7782'],
    jobs: [
      job('J931', 'equipment-delivery', 'NARESH GANDHI, 66', 'MedEquip Hub, Nizampura, Vadodara', '8 Subhanpura, Vadodara', 'Hospital bed + oxygen concentrator', 340, 1500, { distanceKm: 4.3, etaMins: 15, phone: '+91 98250 22987', incentive: 60 }),
    ],
  },
  hearse: {
    title: 'Subvahini / Hearse Van Driver',
    docs: [doc('dl', 'Commercial driving licence'), ...vehicle, police],
    vehicles: ['GJ-06-HV-3009'],
    jobs: [
      job('J941', 'hearse-van', 'KUMAR FAMILY', 'Sterling Hospital, Race Course, Vadodara', 'Khaswadi Crematorium, Vadodara', 'Freezer van · Respectful transit', 600, 0, { distanceKm: 5.6, etaMins: 20, phone: '+91 98250 11900', incentive: 0 }),
    ],
  },
};
