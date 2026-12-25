/** Lightweight client-side Indian KYC validators (UI/UX instant feedback only). */
export const PAN_REGEX = /^[A-Z]{5}[0-9]{4}[A-Z]$/;
export const GSTIN_REGEX = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;
export const IFSC_REGEX = /^[A-Z]{4}0[A-Z0-9]{6}$/;
export const BANK_ACCOUNT_REGEX = /^\d{9,18}$/;
export const PIN_REGEX = /^\d{6}$/;

export function validatePan(val: string): string | undefined {
  const v = val.trim().toUpperCase();
  if (!v) return 'Enter PAN number';
  if (!PAN_REGEX.test(v)) return 'Format: ABCDE1234F';
  return undefined;
}

export function validateGstin(val: string, exempt?: boolean): string | undefined {
  if (exempt) return undefined;
  const v = val.trim().toUpperCase();
  if (!v) return undefined; // optional unless enforced per module
  if (!GSTIN_REGEX.test(v)) return 'Enter valid 15-character GSTIN';
  return undefined;
}

export function validateIfsc(val: string): string | undefined {
  const v = val.trim().toUpperCase();
  if (!v) return 'Enter IFSC code';
  if (!IFSC_REGEX.test(v)) return 'Format: HDFC0001234';
  return undefined;
}

export function validateBankAccount(val: string): string | undefined {
  const v = val.replace(/\s+/g, '');
  if (!v) return 'Enter bank account number';
  if (!BANK_ACCOUNT_REGEX.test(v)) return 'Must be 9 to 18 digits';
  return undefined;
}
