import { connectDatabase, disconnectDatabase } from '../config/db.js';
import { Account } from '../modules/identity/identity.model.js';
import { createStaffAccount } from '../modules/identity/identity.service.js';
import { normalizeEmail } from '../modules/identity/crypto.js';

async function main() {
  const email = process.env.BOOTSTRAP_ADMIN_EMAIL?.trim();
  const password = process.env.BOOTSTRAP_ADMIN_PASSWORD;
  const displayName = process.env.BOOTSTRAP_ADMIN_NAME?.trim() || 'Super Admin';

  if (!email || !password || password.length < 12) {
    throw new Error(
      'Set BOOTSTRAP_ADMIN_EMAIL and BOOTSTRAP_ADMIN_PASSWORD (min 12 chars) before running bootstrap',
    );
  }

  await connectDatabase();
  try {
    const existing = await Account.findOne({ context: 'admin', email: normalizeEmail(email) }).lean();
    if (existing) {
      console.log(`[bootstrap] Admin account already exists for ${normalizeEmail(email)} — skipping`);
      return;
    }

    const created = await createStaffAccount({
      email,
      displayName,
      password,
      staffRole: 'super_admin',
      actorId: 'bootstrap-cli',
      requestId: 'bootstrap-cli',
    });
    console.log(`[bootstrap] Created super_admin account id=${created.id}`);
  } finally {
    await disconnectDatabase();
  }
}

main().catch(err => {
  console.error('[bootstrap] Failed:', err instanceof Error ? err.message : err);
  process.exitCode = 1;
});
