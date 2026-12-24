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
