import type { PhotoName, ServiceImageName } from '@shared/images';

/**
 * Sample data for the demo build. Every name, price and rating is made up.
 * The backend replaces this file; the screens keep the same shapes.
 */
type ServiceKey = 'doctors' | 'medicines' | 'lab' | 'ambulance' | 'video' | 'homevisit' | 'drop' | 'helpdesk';
export const services: { key: ServiceKey & ServiceImageName }[] = [
  { key: 'doctors' },
  { key: 'medicines' },
  { key: 'lab' },
  { key: 'ambulance' },
  { key: 'video' },
  { key: 'homevisit' },
  { key: 'drop' },
  { key: 'helpdesk' },
];

export const concerns = [
  { key: 'heart', image: 'heart' },
  { key: 'dental', image: 'tooth' },
  { key: 'skin', image: 'cream' },
  { key: 'bones', image: 'bone' },
  { key: 'eyes', image: 'eye' },
  { key: 'child', image: 'babybottle' },
  { key: 'chest', image: 'inhaler' },
  { key: 'brain', image: 'brain' },
] as const;

export const availableDoctors: {
  id: string;
  name: string;
  photo: PhotoName;
  speciality: 'cardiologist' | 'dentist' | 'physician';
  rating: string;
  next: string;
  fee: number;
}[] = [
  { id: 'meera', name: 'DR. MEERA SHAH', photo: 'priya', speciality: 'cardiologist', rating: '4.8', next: '5:45 pm', fee: 600 },
  { id: 'arjun', name: 'DR. ARJUN NAIR', photo: 'arjun', speciality: 'dentist', rating: '4.7', next: '4:15 pm', fee: 300 },
  { id: 'rohan', name: 'DR. ROHAN MEHTA', photo: 'rohan', speciality: 'physician', rating: '4.9', next: '6:15 pm', fee: 400 },
];

export const refill = { medicine: 'Telma 40', days: 3 };
