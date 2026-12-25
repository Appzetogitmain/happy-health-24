/**
 * Off while the app is being built: any mobile number and any code open the dashboard,
 * and Register accepts empty fields. Set to true to bring the checks back.
 * A release build always checks.
 */
export const LOGIN_CHECKS = !__DEV__;

/** Fills what was left empty while the checks are off. */
export const SAMPLE_PARTNER = {
  phone: '9825055512',
  business: {
    name: 'CARE CLINIC',
    owner: 'DR. A SHAH',
    city: 'VADODARA',
    address: 'ALKAPURI, VADODARA',
    pincode: '390007',
    photo: '',
  },
};
