export type QuoteItemInput = {
  offeringId: string;
  titleSnapshot: string;
  unitPriceMinor: number;
  qty: number;
};

export type PricingPolicyInput = {
  version: number;
  platformFeeMinor: number;
  platformFeeBps: number;
  deliveryFeeMinor: number;
  taxBps: number;
  currency: 'INR';
};

export function bpsOf(amountMinor: number, bps: number): number {
  return Math.round((amountMinor * bps) / 10_000);
}

export function computeQuoteTotals(items: QuoteItemInput[], policy: PricingPolicyInput) {
  const pricedItems = items.map(item => ({
    ...item,
    lineTotalMinor: item.unitPriceMinor * item.qty,
  }));
  const subtotalMinor = pricedItems.reduce((sum, item) => sum + item.lineTotalMinor, 0);
  const platformFeeMinor = policy.platformFeeMinor + bpsOf(subtotalMinor, policy.platformFeeBps);
  const deliveryFeeMinor = policy.deliveryFeeMinor;
  const taxableMinor = subtotalMinor + platformFeeMinor + deliveryFeeMinor;
  const taxMinor = bpsOf(taxableMinor, policy.taxBps);
  const totalMinor = taxableMinor + taxMinor;

  return {
    items: pricedItems,
    subtotalMinor,
    platformFeeMinor,
    deliveryFeeMinor,
    taxMinor,
    totalMinor,
    currency: policy.currency,
    pricingPolicyVersion: policy.version,
  };
}

export type CancellationPolicyInput = {
  version: number;
  cutoffMinutesBeforeStart: number;
  refundPercentBeforeCutoff: number;
  refundPercentAfterCutoff: number;
};

export function computeCancellationQuote(opts: {
  totalMinor: number;
  scheduledStartAt: Date | null;
  policy: CancellationPolicyInput;
  asOf: Date;
}) {
  const minutesRemaining = opts.scheduledStartAt
    ? (opts.scheduledStartAt.getTime() - opts.asOf.getTime()) / 60_000
    : Infinity;
  const beforeCutoff = minutesRemaining >= opts.policy.cutoffMinutesBeforeStart;
  const refundPercent = beforeCutoff
    ? opts.policy.refundPercentBeforeCutoff
    : opts.policy.refundPercentAfterCutoff;
  const refundMinor = Math.round((opts.totalMinor * refundPercent) / 100);
  const penaltyMinor = opts.totalMinor - refundMinor;

  return {
    policyVersion: opts.policy.version,
    beforeCutoff,
    refundPercent,
    refundMinor,
    penaltyMinor,
  };
}
