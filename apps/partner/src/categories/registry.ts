import type { ServiceImageName } from '@shared/images';
import type { DocSpec } from '@core/rules';
import type { Booking, Work } from '../engines/flow';

/** Everything that differs between categories. A new category is one more entry. */
export type CategoryId = 'doctor' | 'pharmacy' | 'laboratory' | 'ambulance';
export type Service = { id: string; title: string; price: number; on: boolean };
export type Person = { id: string; name: string };

type Category = {
  title: string;
  image: ServiceImageName;
  docs: DocSpec[];
  servicesTitle: string;
  services: Service[];
  staffTitle: string;
  staff: Person[];
  bookings: Booking[];
};

const identity: DocSpec[] = [{ id: 'pan', title: 'PAN card' }];
const licence = (id: string, title: string): DocSpec => ({ id, title, expires: true });
const service = (title: string, price: number): Service => ({ id: title, title, price, on: true });
const job = (id: string, work: Work, title: string, detail: string, when: string, amount: number, code: string, more?: Partial<Booking>): Booking => ({
  id, work, title, detail, when, amount, code, status: 'new', step: 0, entries: {}, ...more,
});

export const categories: Record<CategoryId, Category> = {
  doctor: {
    title: 'Doctor or specialist',
    image: 'doctors',
    docs: [...identity, { id: 'degree', title: 'Degree certificate' }, licence('council', 'Medical council registration')],
    servicesTitle: 'Consultation fees',
    services: [service('Video consultation', 500), service('Audio consultation', 400), service('Chat consultation', 300), service('Clinic visit', 600), service('Home visit', 1200)],
    staffTitle: 'Desk staff',
    staff: [{ id: 's1', name: 'NEHA SHAH' }],
    bookings: [
      job('D101', 'video', 'RAMESH PATEL, 64', 'Sugar review. Two reports shared', 'Today 11:00 am', 500, '4821'),
      job('D102', 'clinic', 'PRIYA MEHTA, 31', 'Fever for three days', 'Today 12:30 pm', 600, '7310'),
      job('D103', 'home', 'KANTABEN JOSHI, 78', 'Knee pain, cannot travel', 'Today 4:00 to 6:00 pm', 1200, '2958'),
    ],
  },
  pharmacy: {
    title: 'Retail pharmacy',
    image: 'medicines',
    docs: [...identity, licence('drug', 'Retail drug licence (Form 20/21)'), { id: 'pharmacist', title: 'Pharmacist certificate' }],
    servicesTitle: 'Delivery options',
    services: [service('Home delivery charge', 30), service('Store pickup', 0)],
    staffTitle: 'Delivery riders',
    staff: [{ id: 'r1', name: 'IMRAN SHAIKH' }, { id: 'r2', name: 'ROHAN PARMAR' }],
    bookings: [
      job('P201', 'order', 'Prescription from Alkapuri', '1.2 km. Home delivery', 'Today 10:40 am', 0, '6104', {
        items: ['Metformin 500 mg, 60 tablets', 'Atorvastatin 10 mg, 30 tablets'],
      }),
    ],
  },
  laboratory: {
    title: 'Pathology laboratory',
    image: 'lab',
    docs: [...identity, licence('clinical', 'Clinical establishment or NABL certificate'), { id: 'pathologist', title: 'Pathologist degree' }],
    servicesTitle: 'Tests and prices',
    services: [service('Complete blood count', 300), service('HbA1c', 450), service('Lipid profile', 600), service('Thyroid T3 T4 TSH', 500)],
    staffTitle: 'Phlebotomists',
    staff: [{ id: 'l1', name: 'KAVYA NAIR' }],
    bookings: [job('L301', 'lab', 'MAHESH PATEL, 62', 'HbA1c, Lipid profile. Home collection, fasting', 'Tomorrow 7:30 am', 1050, '5573')],
  },
  ambulance: {
    title: 'Ambulance service',
    image: 'ambulance',
    docs: [...identity, licence('rc', 'Vehicle RC'), licence('insurance', 'Vehicle insurance'), licence('permit', 'RTO permit and fitness'), licence('dl', 'Driver licence')],
    servicesTitle: 'Rate card',
    services: [service('Base charge', 800), service('Per kilometre', 25), service('Oxygen support', 300), service('ICU equipment', 2000)],
    staffTitle: 'Drivers and vehicles',
    staff: [{ id: 'v1', name: 'SURESH SOLANKI, GJ-06-AB-1234' }],
    bookings: [job('A401', 'trip', 'Manjalpur to SSG Hospital', '7 km. AC ambulance, oxygen needed', 'Now', 1275, '9042')],
  },
};
