import { connectDatabase, disconnectDatabase } from '../config/db.js';
import { CatalogItem } from '../modules/providers/catalog.model.js';

// Master reference catalog ONLY — NO fake doctors, clinics, pharmacies, prices, or sample users.
export const MASTER_CATALOG_SEED = [
  // Doctor specialties
  { category: 'doctor', code: 'DOC-GEN', name: 'General Physician', description: 'Primary care and internal medicine' },
  { category: 'doctor', code: 'DOC-CARD', name: 'Cardiologist', description: 'Heart and vascular care' },
  { category: 'doctor', code: 'DOC-DERM', name: 'Dermatologist', description: 'Skin, hair, and nail care' },
  { category: 'doctor', code: 'DOC-PED', name: 'Pediatrician', description: 'Child and infant care' },
  { category: 'doctor', code: 'DOC-ORTHO', name: 'Orthopedic', description: 'Bone, joint, and muscle care' },
  { category: 'doctor', code: 'DOC-GYN', name: 'Gynecologist', description: 'Women health and obstetrics' },
  { category: 'doctor', code: 'DOC-NEURO', name: 'Neurologist', description: 'Brain, spine, and nerve care' },
  { category: 'doctor', code: 'DOC-EYE', name: 'Ophthalmologist', description: 'Eye and vision care' },
  { category: 'doctor', code: 'DOC-ENT', name: 'ENT Specialist', description: 'Ear, nose, and throat care' },
  { category: 'doctor', code: 'DOC-DENT', name: 'Dentist', description: 'Dental and oral care' },
  { category: 'doctor', code: 'DOC-PULM', name: 'Pulmonologist', description: 'Lung and respiratory care' },
  { category: 'doctor', code: 'DOC-PHYSIO', name: 'Physiotherapist', description: 'Rehabilitation and mobility therapy' },

  // Laboratory reference tests
  { category: 'laboratory', code: 'LAB-CBC', name: 'Complete Blood Count (CBC)', description: 'Routine blood panel' },
  { category: 'laboratory', code: 'LAB-LIPID', name: 'Lipid Profile', description: 'Cholesterol and triglycerides' },
  { category: 'laboratory', code: 'LAB-HBA1C', name: 'HbA1c', description: '3-month average blood glucose' },
  { category: 'laboratory', code: 'LAB-TSH', name: 'Thyroid Profile (TSH)', description: 'Thyroid hormone screening' },
  { category: 'laboratory', code: 'LAB-LFT', name: 'Liver Function Test (LFT)', description: 'Liver enzymes and bilirubin' },
  { category: 'laboratory', code: 'LAB-KFT', name: 'Kidney Function Test (KFT)', description: 'Creatinine, urea, and electrolytes' },
  { category: 'laboratory', code: 'LAB-VITD', name: 'Vitamin D (25-OH)', description: 'Vitamin D deficiency check' },
  { category: 'laboratory', code: 'LAB-VITB12', name: 'Vitamin B12', description: 'B12 level screening' },

  // Pharmacy reference categories / forms
  { category: 'pharmacy', code: 'PHM-RX', name: 'Prescription Medicines', description: 'Requires valid prescription review', attributes: { rxRequired: true } },
  { category: 'pharmacy', code: 'PHM-OTC', name: 'OTC & Daily Care', description: 'Over-the-counter essentials', attributes: { rxRequired: false } },

  // Ambulance vehicle class master definitions
  { category: 'ambulance', code: 'AMB-BLS', name: 'Basic Life Support (BLS)', description: 'Oxygen and basic emergency transport', attributes: { vehicleType: 'bls' } },
  { category: 'ambulance', code: 'AMB-ALS', name: 'Advanced Life Support (ALS)', description: 'Monitor, defibrillator, and trained paramedic', attributes: { vehicleType: 'als' } },
  { category: 'ambulance', code: 'AMB-ICU', name: 'ICU / Ventilator Ambulance', description: 'Critical care transport with ventilator', attributes: { vehicleType: 'icu' } },
] as const;

export async function seedMasterCatalog(): Promise<number> {
  let upserted = 0;
  for (const item of MASTER_CATALOG_SEED) {
    const res = await CatalogItem.updateOne(
      { category: item.category, code: item.code },
      {
        $setOnInsert: {
          category: item.category,
          code: item.code,
          name: item.name,
          description: item.description,
          attributes: 'attributes' in item ? item.attributes : {},
          active: true,
          version: 1,
        },
      },
      { upsert: true },
    );
    if (res.upsertedCount > 0) upserted += 1;
  }
  return upserted;
}

const isCli =
  typeof process.argv[1] === 'string' &&
  (process.argv[1].endsWith('seedCatalog.js') || process.argv[1].endsWith('seedCatalog.ts'));

if (isCli) {
  connectDatabase()
    .then(() => seedMasterCatalog())
    .then(count => console.log(`[seed:catalog] Upserted ${count} master catalog items (${MASTER_CATALOG_SEED.length} total definitions)`))
    .finally(() => disconnectDatabase())
    .catch(err => {
      console.error('[seed:catalog] Failed:', err instanceof Error ? err.message : err);
      process.exitCode = 1;
    });
}
