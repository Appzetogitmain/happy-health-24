import { connectDatabase, disconnectDatabase } from '../config/db.js';
import { env } from '../config/env.js';
import { Account } from '../modules/identity/identity.model.js';
import { ContentVersion } from '../modules/ops/ops.model.js';
import { now } from '../shared/clock.js';

// DEV/STAGING SAMPLE ONLY — replace every text block with legal-approved copy before production.
export const SAMPLE_LEGAL_DOCS = [
  {
    slug: 'privacy-policy',
    locale: 'en',
    title: 'Privacy Policy (Sample Draft)',
    body: 'SAMPLE DRAFT — NOT FOR PRODUCTION. Happy Health 24 collects account contact details, patient profile information, and health records solely to coordinate Doctors, Retail Pharmacy, Laboratory, and Ambulance services. Replace this sample text with legal-counsel-approved policy text before launch.',
  },
  {
    slug: 'terms-of-service',
    locale: 'en',
    title: 'Terms of Service (Sample Draft)',
    body: 'SAMPLE DRAFT — NOT FOR PRODUCTION. By using Happy Health 24, you agree that services are provided by licensed partner organizations and that bookings, refunds, and cancellations follow published platform policies. Replace with legal-approved terms before launch.',
  },
  {
    slug: 'consent-notice',
    locale: 'en',
    title: 'Health Data Consent Notice (Sample Draft)',
    body: 'SAMPLE DRAFT — NOT FOR PRODUCTION. Your health records are encrypted at rest and shared only when you grant explicit time-bound access. You may withdraw consent at any time. Replace with final DPDP-reviewed consent notice before launch.',
  },
  {
    slug: 'sos-disclaimer',
    locale: 'en',
    title: 'Emergency & SOS Disclaimer (Sample Draft)',
    body: 'SAMPLE DRAFT — NOT FOR PRODUCTION. In a life-threatening emergency, always call government emergency services directly (108 / 112). In-app SOS creates inbox alerts for linked family members and does not guarantee external SMS or ambulance arrival until messaging and dispatch integrations are active.',
  },
] as const;

export async function seedDevPolicies(): Promise<{ contentCount: number }> {
  if (env.isProduction) {
    throw new Error('Refusing to seed sample legal drafts in production');
  }

  const author =
    (await Account.findOne({ context: 'admin' }).lean()) ??
    (await Account.findOne({}).lean());
  if (!author) {
    throw new Error('No account exists yet to attribute sample content; run bootstrap:admin or sign in once first.');
  }

  let contentCount = 0;
  for (const doc of SAMPLE_LEGAL_DOCS) {
    const existing = await ContentVersion.findOne({ slug: doc.slug, locale: doc.locale, version: 1 }).lean();
    if (existing) continue;
    await ContentVersion.create({
      slug: doc.slug,
      locale: doc.locale,
      version: 1,
      title: doc.title,
      body: doc.body,
      status: 'published',
      createdBy: author._id,
      approvedBy: author.context === 'admin' ? author._id : null,
      publishedAt: now(),
    });
    contentCount += 1;
  }

  return { contentCount };
}

const isCli =
  typeof process.argv[1] === 'string' &&
  (process.argv[1].endsWith('seedDevPolicies.js') || process.argv[1].endsWith('seedDevPolicies.ts'));

if (isCli) {
  connectDatabase()
    .then(() => seedDevPolicies())
    .then(({ contentCount }) => {
      console.log(`[seed:dev-policies] Created ${contentCount} sample legal drafts (${SAMPLE_LEGAL_DOCS.length} total definitions)`);
    })
    .finally(() => disconnectDatabase())
    .catch(err => {
      console.error('[seed:dev-policies] Failed:', err instanceof Error ? err.message : err);
      process.exitCode = 1;
    });
}
