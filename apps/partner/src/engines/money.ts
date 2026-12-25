/** Sample rates. The real ones are Admin settings, to be confirmed by the client's CA. */
export const RATES = { fee: 0.1, gstOnFee: 0.18, tcs: 0.005, tds: 0.001 };

/** Works in whole paise so the lines always add up. TCS applies to goods, not to healthcare services. */
export function settle(rupees: number, goods: boolean) {
  const gross = Math.round(rupees * 100);
  const fee = Math.round(gross * RATES.fee);
  const gst = Math.round(fee * RATES.gstOnFee);
  const tcs = goods ? Math.round(gross * RATES.tcs) : 0;
  const tds = Math.round(gross * RATES.tds);
  const r = (paise: number) => paise / 100;
  return { gross: r(gross), fee: r(fee), gst: r(gst), tcs: r(tcs), tds: r(tds), net: r(gross - fee - gst - tcs - tds) };
}

export type PlanId = 'commission' | 'hybrid' | 'subscription';

export type PartnerPlan = {
  id: PlanId;
  title: string;
  monthlyFee: number;
  feeLabel: string;
  bestFor: string;
  features: string[];
};

/** Proposed plans from docs/BUSINESS-MODEL-PLAN.md (section 5.1). */
export const PARTNER_PLANS: PartnerPlan[] = [
  {
    id: 'commission',
    title: 'Commission only',
    monthlyFee: 0,
    feeLabel: 'Standard category rate per booking',
    bestFor: 'New or small partners. Zero monthly risk.',
    features: ['Same listing visibility', 'T+2 payout ledger', 'Full booking & OTP workflow'],
  },
  {
    id: 'hybrid',
    title: 'Hybrid',
    monthlyFee: 999,
    feeLabel: 'About half the standard rate per booking',
    bestFor: 'Growing clinics, pharmacies and labs.',
    features: ['Lower per-booking fee', 'Priority campaign slot access', 'Monthly GST & TDS certificates'],
  },
  {
    id: 'subscription',
    title: 'Subscription',
    monthlyFee: 2999,
    feeLabel: '0% or small fixed technology fee per booking',
    bestFor: 'High-volume hospitals, chains and busy stores.',
    features: ['Billing, e-Rx & inventory tools', '1 shared home banner week/month', 'Lowest cost at high volume'],
  },
];

export const AGREEMENT_VERSION = '2026.1';
