import type mongoose from 'mongoose';
import { FinancialObligation, type LedgerAccountCode } from './finance.model.js';

export type JournalLineInput = {
  accountCode: LedgerAccountCode;
  direction: 'debit' | 'credit';
  amountMinor: number;
  entityId?: string | null;
};

export function assertBalancedJournalLines(lines: JournalLineInput[]): {
  totalDebitMinor: number;
  totalCreditMinor: number;
} {
  if (lines.length < 2) {
    throw new Error('Journal entry requires at least two lines');
  }
  let totalDebitMinor = 0;
  let totalCreditMinor = 0;
  for (const line of lines) {
    if (!Number.isSafeInteger(line.amountMinor) || line.amountMinor <= 0) {
      throw new Error('Journal line amountMinor must be a positive safe integer');
    }
    if (line.direction === 'debit') {
      totalDebitMinor += line.amountMinor;
    } else {
      totalCreditMinor += line.amountMinor;
    }
  }
  if (totalDebitMinor !== totalCreditMinor) {
    throw new Error(
      `Unbalanced journal entry: debit ${totalDebitMinor} !== credit ${totalCreditMinor}`,
    );
  }
  return { totalDebitMinor, totalCreditMinor };
}

export function evaluateCodExposure(opts: {
  enabled: boolean;
  maxExposureMinor: number | null;
  heldMinor: number;
  outstandingAssignedMinor: number;
  proposedCollectionMinor: number;
}): { allowed: boolean; reason?: string; prospectiveExposureMinor: number } {
  const prospectiveExposureMinor =
    opts.heldMinor + opts.outstandingAssignedMinor + opts.proposedCollectionMinor;

  if (!opts.enabled) {
    return { allowed: false, reason: 'cod_disabled_for_category', prospectiveExposureMinor };
  }
  if (opts.maxExposureMinor === null) {
    return { allowed: false, reason: 'cod_limit_not_configured', prospectiveExposureMinor };
  }
  if (prospectiveExposureMinor > opts.maxExposureMinor) {
    return { allowed: false, reason: 'cod_exposure_limit_exceeded', prospectiveExposureMinor };
  }
  return { allowed: true, prospectiveExposureMinor };
}

export function computeAvailableRefundMinor(
  capturedMinor: number,
  committedRefundsMinor: number,
): number {
  return Math.max(0, capturedMinor - committedRefundsMinor);
}

export function computePartnerPayableMinor(amounts: {
  totalMinor: number;
  platformFeeMinor: number;
  taxMinor: number;
}): number {
  return Math.max(0, amounts.totalMinor - amounts.taxMinor - amounts.platformFeeMinor);
}

export async function ensurePartnerObligation(
  booking: {
    _id: mongoose.Types.ObjectId;
    organizationId: mongoose.Types.ObjectId;
    amounts?: { totalMinor: number; platformFeeMinor: number; taxMinor: number; currency?: string } | null;
  },
  session?: mongoose.ClientSession,
): Promise<number> {
  if (!booking.amounts) return 0;
  const partnerMinor = computePartnerPayableMinor(booking.amounts);
  await FinancialObligation.findOneAndUpdate(
    { bookingId: booking._id, kind: 'partner_payout' },
    {
      $setOnInsert: {
        organizationId: booking.organizationId,
        amountMinor: partnerMinor,
        currency: 'INR',
        status: 'not_eligible',
      },
    },
    { upsert: true, ...(session ? { session } : {}) },
  );
  return partnerMinor;
}
