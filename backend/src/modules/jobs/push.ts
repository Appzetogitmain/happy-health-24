import type mongoose from 'mongoose';
import { DeviceToken } from '../identity/identity.model.js';
import { sendFcmMulticast, type FcmPayload } from '../platform/firebase.js';

export async function sendPushToAccounts(
  accountIds: Array<mongoose.Types.ObjectId | string>,
  payload: FcmPayload,
): Promise<{ sentCount: number; failedCount: number; prunedTokens: number }> {
  if (accountIds.length === 0) {
    return { sentCount: 0, failedCount: 0, prunedTokens: 0 };
  }
  const rows = await DeviceToken.find({ accountId: { $in: accountIds } })
    .select('token')
    .lean();
  if (rows.length === 0) {
    return { sentCount: 0, failedCount: 0, prunedTokens: 0 };
  }

  const res = await sendFcmMulticast(
    rows.map(r => r.token),
    payload,
  );

  // Automatically remove expired/unregistered tokens so DB stays clean.
  if (res.invalidTokens.length > 0) {
    await DeviceToken.deleteMany({ token: { $in: res.invalidTokens } });
  }

  return {
    sentCount: res.sentCount,
    failedCount: res.failedCount,
    prunedTokens: res.invalidTokens.length,
  };
}
