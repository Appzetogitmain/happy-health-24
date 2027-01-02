import { connectDatabase, disconnectDatabase } from '../config/db.js';
import { now } from '../shared/clock.js';
import { getAllDefaultServiceForms } from '../modules/providers/defaultServiceForms.js';
import { ServiceFormSchema } from '../modules/providers/serviceForms.model.js';

export async function seedServiceForms(): Promise<number> {
  const defs = getAllDefaultServiceForms();
  let upserted = 0;
  for (const def of defs) {
    const res = await ServiceFormSchema.updateOne(
      { category: def.category, version: 1 },
      {
        $setOnInsert: {
          category: def.category,
          version: 1,
          status: 'published',
          title: def.title,
          subtitle: def.subtitle,
          complianceNote: def.complianceNote,
          adminChecklist: def.adminChecklist,
          phases: def.phases,
          publishedAt: now(),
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
  (process.argv[1].endsWith('seedServiceForms.js') || process.argv[1].endsWith('seedServiceForms.ts'));

if (isCli) {
  connectDatabase()
    .then(() => seedServiceForms())
    .then(count => console.log(`[seed:service-forms] Upserted ${count} service form schemas (17 total)`))
    .finally(() => disconnectDatabase())
    .catch(err => {
      console.error('[seed:service-forms] Failed:', err instanceof Error ? err.message : err);
      process.exitCode = 1;
    });
}
