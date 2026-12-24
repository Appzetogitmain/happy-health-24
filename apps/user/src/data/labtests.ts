import type { ServiceImageName } from '@shared/images';

/**
 * Lab sections from the User SOW, section 11.1. Each opens and closes like a drawer.
 * Admin can add sections; the third one shows how such a section looks. Prices are samples.
 */
export type LabTest = {
  id: string;
  name: string;
  about: string;
  before: string;
  sample: string;
  hours: number;
  fast: number;
  price: number;
  mrp: number;
  image: ServiceImageName;
  includes: string[];
  package?: boolean;
};
type Row = readonly [
  id: string,
  name: string,
  about: string,
  sample: string,
  fast: number,
  hours: number,
  price: number,
  mrp: number,
  includes?: string[],
];
export const labSections: { id: string; title: string; image: ServiceImageName; groups: { title: string; tests: Row[] }[] }[] = [
  {
    id: 'pathology',
    title: 'Pathology laboratory',
    image: 'lab',
    groups: [
      {
        title: 'Blood (hematology)',
        tests: [
          [
            'cbc',
            'Complete blood count',
            'Checks for infection and anaemia',
            'Blood',
            0,
            12,
            320,
            450,
            ['Haemoglobin', 'White cells', 'Red cells', 'Platelets', 'Haematocrit', 'MCV'],
          ],
          ['esr', 'ESR', 'A sign of inflammation', 'Blood', 0, 12, 120, 180],
          ['ptinr', 'PT / INR', 'How fast blood clots', 'Blood', 0, 12, 350, 500],
          ['group', 'Blood grouping', 'ABO and Rh group', 'Blood', 0, 6, 150, 220],
        ],
      },
      {
        title: 'Biochemistry',
        tests: [
          [
            'sugar',
            'Blood sugar, fasting and after food',
            'Checks sugar control',
            'Blood',
            8,
            12,
            160,
            240,
            ['Fasting sugar', 'Sugar after food'],
          ],
          ['hba1c', 'HbA1c', 'Average sugar over 3 months', 'Blood', 0, 12, 380, 550, ['HbA1c', 'Average glucose']],
          [
            'lipid',
            'Lipid profile',
            'Checks cholesterol and heart risk',
            'Blood',
            10,
            24,
            420,
            650,
            ['Total cholesterol', 'HDL', 'LDL', 'Triglycerides', 'VLDL', 'LDL/HDL ratio', 'Non-HDL', 'Total/HDL ratio'],
          ],
          [
            'lft',
            'Liver function (LFT)',
            'Checks the liver',
            'Blood',
            0,
            24,
            520,
            800,
            ['SGOT', 'SGPT', 'Bilirubin', 'Alkaline phosphatase', 'Albumin', 'Total protein'],
          ],
          ['kft', 'Kidney function (KFT)', 'Checks the kidneys', 'Blood', 0, 24, 540, 820, ['Creatinine', 'Urea', 'Uric acid', 'Calcium']],
          ['electrolytes', 'Electrolytes', 'Salts in the blood', 'Blood', 0, 12, 360, 520, ['Sodium', 'Potassium', 'Chloride']],
          ['vitamind', 'Vitamin D3', 'Checks the bone vitamin', 'Blood', 0, 24, 650, 1100],
          ['b12', 'Vitamin B12', 'Checks nerves and blood', 'Blood', 0, 24, 600, 950],
          ['iron', 'Iron and ferritin', 'Checks iron stores', 'Blood', 10, 24, 720, 1050, ['Iron', 'Ferritin', 'TIBC']],
        ],
      },
      {
        title: 'Hormones',
        tests: [
          ['thyroid', 'Thyroid profile', 'Checks how the thyroid is working', 'Blood', 0, 24, 450, 700, ['T3', 'T4', 'TSH']],
          ['reproductive', 'Reproductive hormones', 'FSH, LH and prolactin', 'Blood', 0, 24, 980, 1500, ['FSH', 'LH', 'Prolactin']],
          ['cortisol', 'Cortisol', 'Stress hormone, morning sample', 'Blood', 0, 24, 520, 780],
          ['insulin', 'Insulin, fasting', 'Checks insulin resistance', 'Blood', 10, 24, 560, 850],
        ],
      },
      {
        title: 'Infections',
        tests: [
          ['urine', 'Urine routine', 'Checks for infection', 'Urine', 0, 12, 140, 200],
          ['culture', 'Culture', 'Finds the germ and the right medicine', 'Urine or blood', 0, 72, 650, 900],
          ['dengue', 'Dengue', 'NS1, IgG and IgM', 'Blood', 0, 12, 850, 1300, ['NS1 antigen', 'IgG', 'IgM']],
          ['malaria', 'Malaria', 'Smear and antigen', 'Blood', 0, 6, 300, 450],
          ['typhoid', 'Typhoid', 'Widal test', 'Blood', 0, 12, 280, 400],
          ['hiv', 'HIV', 'Private and confidential', 'Blood', 0, 24, 480, 700],
          ['hbsag', 'Hepatitis B (HBsAg)', 'Screening', 'Blood', 0, 12, 320, 480],
          ['hcv', 'Hepatitis C (HCV)', 'Screening', 'Blood', 0, 24, 560, 800],
          ['crp', 'CRP', 'A sign of infection', 'Blood', 0, 12, 420, 600],
          ['ra', 'RA factor', 'Checks for arthritis', 'Blood', 0, 24, 400, 600],
        ],
      },
      {
        title: 'Body fluids and molecular tests',
        tests: [
          ['fluid', 'Body fluid examination', 'Collected at a hospital', 'Body fluid', 0, 24, 700, 1000],
          ['rtpcr', 'RT-PCR', 'Finds a virus by its genes', 'Swab', 0, 24, 900, 1400],
          ['genexpert', 'GeneXpert for TB', 'Finds TB and drug resistance', 'Sputum', 0, 24, 1900, 2600],
        ],
      },
    ],
  },
  {
    id: 'histopathology',
    title: 'Histopathology and cytopathology',
    image: 'xray',
    groups: [
      {
        title: 'Biopsy',
        tests: [
          ['biopsysmall', 'Small biopsy', 'Needs a doctor’s sample', 'Tissue', 0, 96, 1200, 1700],
          ['biopsylarge', 'Medium or large tumour sample', 'Needs a doctor’s sample', 'Tissue', 0, 120, 2800, 3800],
          ['marrow', 'Bone marrow biopsy', 'Needs a hospital visit', 'Bone marrow', 0, 120, 3200, 4500],
        ],
      },
      {
        title: 'Cell tests',
        tests: [
          ['fnac', 'FNAC', 'Fine needle sample of a lump', 'Cells', 0, 48, 900, 1300],
          ['pap', 'Pap smear', 'Screens for cervical cancer', 'Cells', 0, 72, 650, 950],
          ['lbc', 'Liquid-based Pap smear', 'Clearer Pap test', 'Cells', 0, 72, 1100, 1600],
          ['fluidcytology', 'Fluid cytology', 'Looks for unusual cells', 'Body fluid', 0, 48, 800, 1200],
        ],
      },
      {
        title: 'Special panels',
        tests: [
          ['ihc', 'IHC panel', 'Guides cancer treatment', 'Tissue', 0, 168, 4500, 6000],
          ['frozen', 'Frozen section', 'Read during surgery', 'Tissue', 0, 1, 3500, 4800],
        ],
      },
    ],
  },
  {
    id: 'allergy',
    title: 'Allergy tests',
    image: 'inhaler',
    groups: [
      {
        title: 'Allergy',
        tests: [
          ['ige', 'Total IgE', 'A sign of allergy', 'Blood', 0, 24, 620, 900],
          ['foodallergy', 'Food allergy panel', 'Common foods', 'Blood', 0, 72, 2900, 4200],
        ],
      },
    ],
  },
];
const make = (image: ServiceImageName, [id, name, about, sample, fast, hours, price, mrp, includes]: Row): LabTest => ({
  id,
  name,
  about,
  sample,
  fast,
  hours,
  price,
  mrp,
  image,
  includes: includes ?? [name],
  before: fast ? `Fast for ${fast} hours` : 'No fasting',
});
export const tests: LabTest[] = [
  {
    ...make('clipboard', [
      'fullbody',
      'Full body check-up',
      'A yearly check of the main organs',
      'Blood and urine',
      10,
      24,
      1499,
      2999,
      ['Blood count', 'Liver function', 'Kidney function', 'Lipid profile', 'Thyroid profile', 'Blood sugar', 'Vitamin D', 'Urine routine'],
    ]),
    package: true,
  },
  {
    ...make('heart', [
      'hearthealth',
      'Heart health package',
      'Cholesterol, sugar and heart markers',
      'Blood',
      10,
      24,
      999,
      1800,
      ['Lipid profile', 'HbA1c', 'CRP', 'Kidney function', 'Blood sugar', 'Electrolytes'],
    ]),
    package: true,
  },
  {
    ...make('drop', [
      'diabetescare',
      'Diabetes care package',
      'Sugar control and kidney check',
      'Blood and urine',
      8,
      18,
      699,
      1250,
      ['HbA1c', 'Fasting sugar', 'Kidney function', 'Urine microalbumin'],
    ]),
    package: true,
  },
  ...labSections.flatMap(s => s.groups.flatMap(g => g.tests.map(t => make(s.image, t)))),
];
export const testOf = (id: string) => tests.find(t => t.id === id)!;
