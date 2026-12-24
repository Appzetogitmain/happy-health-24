import type { ServiceImageName } from '@shared/images';

/** The four doctor pillars and every speciality listed in the User SOW, section 10.3. Admin can add more later. */
export type Pillar = 'Allopathy' | 'AYUSH' | 'Dental' | 'Physio';
export const pillars: Pillar[] = ['Allopathy', 'AYUSH', 'Dental', 'Physio'];
export type Speciality = { id: string; title: string; doctor: string; image: ServiceImageName; pillar: Pillar; group: string };

type Entry = readonly [id: string, title: string, doctor: string, image: ServiceImageName];
const groups: [Pillar, string, Entry[]][] = [
  [
    'Allopathy',
    'General and primary care',
    [
      ['general', 'General physician', 'General physician', 'doctors'],
      ['family', 'Family physician', 'Family physician', 'doctors'],
    ],
  ],
  [
    'Allopathy',
    'Women, children and seniors',
    [
      ['gynae', 'Gynecology', 'Gynecologist and obstetrician', 'babybottle'],
      ['fertility', 'Fertility and IVF', 'Fertility specialist', 'babybottle'],
      ['child', 'Child care', 'Pediatrician', 'babybottle'],
      ['geriatric', 'Senior citizen care', 'Geriatrician', 'homevisit'],
    ],
  ],
  [
    'Allopathy',
    'Heart, brain and nerves',
    [
      ['heart', 'Heart', 'Cardiologist', 'heart'],
      ['heartint', 'Heart procedures', 'Interventional cardiologist', 'heart'],
      ['ctvs', 'Heart and chest surgery', 'Cardiothoracic surgeon', 'heart'],
      ['brain', 'Brain and nerves', 'Neurologist', 'brain'],
      ['neurosurgery', 'Brain and spine surgery', 'Neurosurgeon', 'brain'],
    ],
  ],
  [
    'Allopathy',
    'Bones, eyes and ENT',
    [
      ['bones', 'Bones and joints', 'Orthopedic surgeon', 'bone'],
      ['spine', 'Spine surgery', 'Spine surgeon', 'bone'],
      ['sportsmed', 'Sports medicine', 'Sports medicine specialist', 'bandage'],
      ['eyes', 'Eyes', 'Ophthalmologist', 'eye'],
      ['retina', 'Retina', 'Retina specialist', 'eye'],
      ['cornea', 'Cornea', 'Cornea specialist', 'eye'],
      ['glaucoma', 'Glaucoma', 'Glaucoma specialist', 'eye'],
      ['childeye', 'Children’s eyes', 'Pediatric ophthalmologist', 'eye'],
      ['ent', 'Ear, nose and throat', 'ENT specialist', 'doctors'],
    ],
  ],
  [
    'Allopathy',
    'Organs, hormones and metabolism',
    [
      ['stomach', 'Stomach and liver', 'Gastroenterologist', 'medicines'],
      ['gisurgery', 'Stomach surgery', 'Surgical gastroenterologist', 'syringe'],
      ['diabetes', 'Diabetes and hormones', 'Endocrinologist', 'drop'],
      ['kidney', 'Kidney', 'Nephrologist', 'monitor'],
      ['urology', 'Urology', 'Urologist and andrologist', 'doctors'],
      ['chest', 'Chest and lungs', 'Pulmonologist', 'inhaler'],
      ['blood', 'Blood disorders', 'Hematologist', 'drop'],
      ['arthritis', 'Arthritis', 'Rheumatologist', 'bone'],
    ],
  ],
  [
    'Allopathy',
    'Cancer and surgery',
    [
      ['oncology', 'Cancer medicine', 'Medical oncologist', 'shield'],
      ['oncosurgery', 'Cancer surgery', 'Surgical oncologist', 'syringe'],
      ['radiation', 'Radiation for cancer', 'Radiation oncologist', 'xray'],
      ['surgery', 'General surgery', 'General and laparoscopic surgeon', 'syringe'],
      ['plastic', 'Plastic surgery', 'Plastic and cosmetic surgeon', 'bandage'],
      ['bariatric', 'Weight-loss surgery', 'Bariatric surgeon', 'syringe'],
      ['vascular', 'Blood vessel surgery', 'Vascular surgeon', 'drop'],
    ],
  ],
  [
    'Allopathy',
    'Skin, mind and other care',
    [
      ['skin', 'Skin and hair', 'Dermatologist', 'cream'],
      ['mind', 'Mental health', 'Psychiatrist', 'brain'],
      ['pain', 'Critical care and pain', 'Pain management specialist', 'monitor'],
      ['allergy', 'Allergy', 'Allergist and immunologist', 'inhaler'],
      ['infection', 'Infectious diseases', 'Infectious disease specialist', 'thermometer'],
      ['intradiology', 'Scan-guided treatment', 'Interventional radiologist', 'xray'],
    ],
  ],
  [
    'AYUSH',
    'Indian systems of medicine',
    [
      ['ayurveda', 'Ayurveda', 'Ayurvedic doctor', 'cream'],
      ['yoga', 'Yoga and naturopathy', 'Yoga and naturopathy specialist', 'shield'],
      ['unani', 'Unani', 'Unani doctor', 'medicines'],
      ['siddha', 'Siddha', 'Siddha doctor', 'medicines'],
      ['homeopathy', 'Homeopathy', 'Homeopathic doctor', 'medicines'],
      ['sowarigpa', 'Sowa-Rigpa', 'Sowa-Rigpa practitioner', 'cream'],
    ],
  ],
  [
    'Dental',
    'Dental care',
    [
      ['dental', 'General dentist', 'Dentist', 'tooth'],
      ['oralsurgery', 'Jaw and wisdom teeth', 'Oral and maxillofacial surgeon', 'syringe'],
      ['implant', 'Implants', 'Dental implantologist', 'tooth'],
      ['rootcanal', 'Root canal', 'Endodontist', 'tooth'],
      ['braces', 'Braces and aligners', 'Orthodontist', 'tooth'],
      ['crowns', 'Crowns and dentures', 'Prosthodontist', 'tooth'],
      ['gums', 'Gums', 'Periodontist', 'tooth'],
      ['childdental', 'Children’s teeth', 'Pedodontist', 'babybottle'],
      ['smile', 'Cosmetic dentistry', 'Cosmetic dentist', 'tooth'],
    ],
  ],
  [
    'Physio',
    'Physiotherapy',
    [
      ['physio', 'Bones and muscles', 'Orthopedic physiotherapist', 'bone'],
      ['neurophysio', 'Stroke and nerves', 'Neurological physiotherapist', 'brain'],
      ['sports', 'Sports and spine', 'Sports physiotherapist', 'bandage'],
      ['cardiophysio', 'Heart, lung and after surgery', 'Cardiopulmonary physiotherapist', 'inhaler'],
      ['childphysio', 'Children', 'Pediatric physiotherapist', 'babybottle'],
      ['womenphysio', 'Women’s health', 'Women’s health physiotherapist', 'heart'],
      ['seniorphysio', 'Seniors and home visits', 'Geriatric physiotherapist', 'homevisit'],
    ],
  ],
];
export const specialities: Speciality[] = groups.flatMap(([pillar, group, list]) =>
  list.map(([id, title, doctor, image]) => ({ id, title, doctor, image, pillar, group })),
);
export const specialityOf = (id: string) => specialities.find(s => s.id === id)!;
export const groupsOf = (pillar: Pillar) => groups.filter(g => g[0] === pillar).map(g => g[1]);
