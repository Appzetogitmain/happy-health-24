import { connectDatabase, disconnectDatabase } from '../config/db.js';
import { env } from '../config/env.js';
import { normalizeEmail } from '../modules/identity/crypto.js';
import { Account } from '../modules/identity/identity.model.js';
import { createStaffAccount } from '../modules/identity/identity.service.js';

async function main() {
  const email = process.env.SEED_ADMIN_EMAIL?.trim();
  const password = process.env.SEED_ADMIN_PASSWORD;
  const displayName = process.env.SEED_ADMIN_NAME?.trim() || 'Super Admin';

  if (!email || !password) {
    throw new Error('Set SEED_ADMIN_EMAIL and SEED_ADMIN_PASSWORD before running seed:admin');
  }
  if (env.isProduction && password.length < 12) {
    throw new Error('SEED_ADMIN_PASSWORD must be at least 12 characters in production');
  }
  if (!env.isProduction && password.length < 12) {
    console.warn('[seed:admin] Warning: password is under 12 characters — use a strong password outside local dev');
  }

  await connectDatabase();
  try {
    const normalized = normalizeEmail(email);
    const existing = await Account.findOne({ context: 'admin', email: normalized }).lean();
    if (existing) {
      console.log(`[seed:admin] Admin account already exists for ${normalized} — skipping`);
      return;
    }

    const created = await createStaffAccount({
      email,
      displayName,
      password,
      staffRole: 'super_admin',
      actorId: 'seed-admin-cli',
      requestId: 'seed-admin-cli',
    });
    console.log(`[seed:admin] Created super_admin account id=${created.id}`);
  } finally {
    await disconnectDatabase();
  }
}

main().catch(err => {
  console.error('[seed:admin] Failed:', err instanceof Error ? err.message : err);
  process.exitCode = 1;
});
