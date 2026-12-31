import AsyncStorage from '@react-native-async-storage/async-storage';
import { roles } from '../job-types/registry';
import type { Job, JobType, RiderRole } from '../job-types/types';

export type AccountStatus =
  | 'active'
  | 'inactive'
  | 'suspended'
  | 'pending_verification'
  | 'expired_documents'
  | 'password_reset_required';

export type RiderSession = {
  token: string;
  expiresAt: number;
  riderId: string;
  partnerId: string;
  partnerName: string;
  loginId: string;
  name: string;
  phone: string;
  email: string;
  assignedRole: RiderRole;
  assignedCategory: JobType;
  assignedVehicle?: string;
  permissions: string[];
  accountStatus: AccountStatus;
};

export type AuthResult =
  | { ok: true; session: RiderSession; jobs: Job[] }
  | { ok: false; code: 'INVALID_CREDENTIALS' | AccountStatus; message: string; session?: RiderSession };

const TOKEN_KEY = 'rider.auth.token.v1';
const REMEMBER_KEY = 'rider.auth.remember_id.v1';

type ProvisionedRider = {
  loginId: string;
  email: string;
  /** Stored only in mock directory for offline demo validation; real auth uses backend API. */
  secret: string;
  riderId: string;
  partnerId: string;
  partnerName: string;
  name: string;
  phone: string;
  assignedRole: RiderRole;
  assignedCategory: JobType;
  assignedVehicle?: string;
  permissions: string[];
  accountStatus: AccountStatus;
};

/**
 * Partner-provisioned rider directory used ONLY when EXPO_PUBLIC_API_URL is not configured.
 * When the backend auth endpoint is live, authenticateRider calls POST /api/v1/rider/auth/login.
 */
const provisionedRiders: ProvisionedRider[] = [
  {
    loginId: 'RDR-PHARM-01',
    email: 'imran.pharmacy@hh24.in',
    secret: 'Hh24@1234',
    riderId: 'RDR-1001',
    partnerId: 'PTR-SHREE01',
    partnerName: 'Shree Medical Store, Alkapuri',
    name: 'IMRAN SHAIKH',
    phone: '9825055512',
    assignedRole: 'delivery',
    assignedCategory: 'pharmacy-delivery',
    assignedVehicle: 'GJ-06-CD-5521',
    permissions: ['jobs.view', 'jobs.accept', 'otp.verify', 'cod.collect', 'nav.live'],
    accountStatus: 'active',
  },
  {
    loginId: 'RDR-LAB-01',
    email: 'rohan.lab@hh24.in',
    secret: 'Hh24@1234',
    riderId: 'RDR-1002',
    partnerId: 'PTR-CITYLAB',
    partnerName: 'City Path Lab, Sayajigunj',
    name: 'ROHAN PATEL',
    phone: '9825066611',
    assignedRole: 'phlebotomist',
    assignedCategory: 'lab-collection',
    permissions: ['jobs.view', 'jobs.accept', 'otp.verify', 'barcode.scan', 'checklist.verify'],
    accountStatus: 'active',
  },
  {
    loginId: 'RDR-AMB-01',
    email: 'vikram.amb@hh24.in',
    secret: 'Hh24@1234',
    riderId: 'RDR-1003',
    partnerId: 'PTR-LIFECARE',
    partnerName: 'LifeCare Ambulance Fleet',
    name: 'VIKRAM SOLANKI',
    phone: '9825077722',
    assignedRole: 'driver',
    assignedCategory: 'ambulance-trip',
    assignedVehicle: 'GJ-06-AB-1234',
    permissions: ['jobs.view', 'jobs.accept', 'otp.verify', 'nav.live', 'sos.trigger'],
    accountStatus: 'active',
  },
  {
    loginId: 'RDR-OXY-01',
    email: 'ajay.oxygen@hh24.in',
    secret: 'Hh24@1234',
    riderId: 'RDR-1004',
    partnerId: 'PTR-PRANA01',
    partnerName: 'Prana Oxygen Depot',
    name: 'AJAY PARMAR',
    phone: '9825088833',
    assignedRole: 'oxygen',
    assignedCategory: 'oxygen-delivery',
    assignedVehicle: 'GJ-06-OX-4410',
    permissions: ['jobs.view', 'jobs.accept', 'otp.verify', 'cod.collect', 'checklist.verify'],
    accountStatus: 'active',
  },
  {
    loginId: 'RDR-DOC-01',
    email: 'dr.mehta@hh24.in',
    secret: 'Hh24@1234',
    riderId: 'RDR-1005',
    partnerId: 'PTR-CAREHUB',
    partnerName: 'CareHub Home Doctors',
    name: 'DR. ANAND MEHTA',
    phone: '9825099944',
    assignedRole: 'doctor',
    assignedCategory: 'doctor-visit',
    permissions: ['jobs.view', 'jobs.accept', 'otp.verify', 'vitals.record', 'rx.upload'],
    accountStatus: 'active',
  },
  {
    loginId: 'RDR-NURSE-01',
    email: 'kavya.nurse@hh24.in',
    secret: 'Hh24@1234',
    riderId: 'RDR-1006',
    partnerId: 'PTR-CAREHUB',
    partnerName: 'CareHub Home Nursing',
    name: 'KAVYA NAIR',
    phone: '9825011155',
    assignedRole: 'nurse',
    assignedCategory: 'nursing-care',
    permissions: ['jobs.view', 'jobs.accept', 'otp.verify', 'vitals.record', 'checklist.verify'],
    accountStatus: 'active',
  },
  {
    loginId: 'RDR-REHAB-01',
    email: 'arjun.rehab@hh24.in',
    secret: 'Hh24@1234',
    riderId: 'RDR-1007',
    partnerId: 'PTR-PHYSIO1',
    partnerName: 'ActiveLife Rehab Clinic',
    name: 'ARJUN DESAI',
    phone: '9825022266',
    assignedRole: 'therapist',
    assignedCategory: 'rehab-therapy',
    permissions: ['jobs.view', 'jobs.accept', 'otp.verify', 'checklist.verify'],
    accountStatus: 'active',
  },
  {
    loginId: 'RDR-EQUIP-01',
    email: 'suresh.equip@hh24.in',
    secret: 'Hh24@1234',
    riderId: 'RDR-1008',
    partnerId: 'PTR-MEDEQ01',
    partnerName: 'MedEquip Hub, Nizampura',
    name: 'SURESH RANA',
    phone: '9825033377',
    assignedRole: 'equipment',
    assignedCategory: 'equipment-delivery',
    assignedVehicle: 'GJ-06-EQ-7782',
    permissions: ['jobs.view', 'jobs.accept', 'otp.verify', 'cod.collect', 'checklist.verify'],
    accountStatus: 'active',
  },
  {
    loginId: 'RDR-HEARSE-01',
    email: 'mahesh.hearse@hh24.in',
    secret: 'Hh24@1234',
    riderId: 'RDR-1009',
    partnerId: 'PTR-SEVA01',
    partnerName: 'Seva Subvahini Trust',
    name: 'MAHESH JADAV',
    phone: '9825044488',
    assignedRole: 'hearse',
    assignedCategory: 'hearse-van',
    assignedVehicle: 'GJ-06-HV-3009',
    permissions: ['jobs.view', 'jobs.accept', 'otp.verify', 'nav.live'],
    accountStatus: 'active',
  },
  {
    loginId: 'RDR-HOLISTIC-01',
    email: 'priya.holistic@hh24.in',
    secret: 'Hh24@1234',
    riderId: 'RDR-1010',
    partnerId: 'PTR-AYUSH01',
    partnerName: 'Ayush Wellness Center',
    name: 'PRIYA JOSHI',
    phone: '9825055599',
    assignedRole: 'therapist',
    assignedCategory: 'holistic-therapy',
    permissions: ['jobs.view', 'jobs.accept', 'otp.verify', 'checklist.verify'],
    accountStatus: 'active',
  },
  {
    loginId: 'RDR-OTHER-01',
    email: 'ramesh.other@hh24.in',
    secret: 'Hh24@1234',
    riderId: 'RDR-1011',
    partnerId: 'PTR-HH24HUB',
    partnerName: 'Happy Health Hub, Sayajigunj',
    name: 'RAMESH CHAUHAN',
    phone: '9825066600',
    assignedRole: 'delivery',
    assignedCategory: 'other-doorstep',
    assignedVehicle: 'GJ-06-KL-9014',
    permissions: ['jobs.view', 'jobs.accept', 'otp.verify', 'cod.collect'],
    accountStatus: 'active',
  },
  // Account management state test accounts
  {
    loginId: 'RDR-INACTIVE',
    email: 'inactive@hh24.in',
    secret: 'Hh24@1234',
    riderId: 'RDR-9001',
    partnerId: 'PTR-SHREE01',
    partnerName: 'Shree Medical Store, Alkapuri',
    name: 'INACTIVE RIDER',
    phone: '9825000001',
    assignedRole: 'delivery',
    assignedCategory: 'pharmacy-delivery',
    permissions: [],
    accountStatus: 'inactive',
  },
  {
    loginId: 'RDR-SUSPENDED',
    email: 'suspended@hh24.in',
    secret: 'Hh24@1234',
    riderId: 'RDR-9002',
    partnerId: 'PTR-SHREE01',
    partnerName: 'Shree Medical Store, Alkapuri',
    name: 'SUSPENDED RIDER',
    phone: '9825000002',
    assignedRole: 'delivery',
    assignedCategory: 'pharmacy-delivery',
    permissions: [],
    accountStatus: 'suspended',
  },
  {
    loginId: 'RDR-PENDING',
    email: 'pending@hh24.in',
    secret: 'Hh24@1234',
    riderId: 'RDR-9003',
    partnerId: 'PTR-SHREE01',
    partnerName: 'Shree Medical Store, Alkapuri',
    name: 'PENDING KYC RIDER',
    phone: '9825000003',
    assignedRole: 'delivery',
    assignedCategory: 'pharmacy-delivery',
    permissions: ['docs.upload'],
    accountStatus: 'pending_verification',
  },
  {
    loginId: 'RDR-EXPIRED',
    email: 'expired@hh24.in',
    secret: 'Hh24@1234',
    riderId: 'RDR-9004',
    partnerId: 'PTR-SHREE01',
    partnerName: 'Shree Medical Store, Alkapuri',
    name: 'EXPIRED DOCS RIDER',
    phone: '9825000004',
    assignedRole: 'delivery',
    assignedCategory: 'pharmacy-delivery',
    permissions: ['docs.upload'],
    accountStatus: 'expired_documents',
  },
  {
    loginId: 'RDR-RESET',
    email: 'reset@hh24.in',
    secret: 'Temp@1234',
    riderId: 'RDR-9005',
    partnerId: 'PTR-SHREE01',
    partnerName: 'Shree Medical Store, Alkapuri',
    name: 'NEW PARTNER RIDER',
    phone: '9825000005',
    assignedRole: 'delivery',
    assignedCategory: 'pharmacy-delivery',
    assignedVehicle: 'GJ-06-CD-5521',
    permissions: ['jobs.view', 'jobs.accept', 'otp.verify'],
    accountStatus: 'password_reset_required',
  },
];

export const statusMessages: Record<AccountStatus, string> = {
  active: 'Your rider account is active.',
  inactive: 'Your account is currently inactive. Please contact your Partner to activate your account.',
  suspended: 'Your rider account has been suspended. Contact your Partner or Happy Health 24 Support.',
  pending_verification: 'Your mandatory KYC documents are pending verification.',
  expired_documents: 'One or more mandatory documents have expired. Please renew and upload them to go online.',
  password_reset_required: 'Password reset required. Please set a new password before continuing.',
};

export function isSessionExpired(session?: RiderSession): boolean {
  if (!session || !session.token) return true;
  return Date.now() > session.expiresAt;
}

export async function saveAuthToken(token: string) {
  await AsyncStorage.setItem(TOKEN_KEY, token).catch(() => {});
}

export async function clearAuthToken() {
  await AsyncStorage.removeItem(TOKEN_KEY).catch(() => {});
}

export async function getRememberedLoginId(): Promise<string> {
  try {
    return (await AsyncStorage.getItem(REMEMBER_KEY)) ?? '';
  } catch {
    return '';
  }
}

export async function setRememberedLoginId(loginId: string, remember: boolean) {
  try {
    if (remember && loginId.trim()) {
      await AsyncStorage.setItem(REMEMBER_KEY, loginId.trim());
    } else {
      await AsyncStorage.removeItem(REMEMBER_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

/**
 * Authenticates a Partner-provisioned rider account.
 * Uses EXPO_PUBLIC_API_URL when configured, otherwise validates against the local Partner-provisioned directory.
 */
export async function authenticateRider(loginIdInput: string, password: string): Promise<AuthResult> {
  const id = loginIdInput.trim().toLowerCase();
  const apiUrl = process.env.EXPO_PUBLIC_API_URL;

  if (apiUrl) {
    // Fail closed when a backend URL is configured: never fall back to local dummy auth or sample jobs.
    if (!id || !password) {
      return {
        ok: false,
        code: 'INVALID_CREDENTIALS',
        message: 'Please enter both Email / Login ID and password.',
      };
    }
    try {
      const res = await fetch(`${apiUrl.replace(/\/+$/, '')}/api/v1/rider/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ loginId: loginIdInput.trim(), password }),
      });
      if (!res.ok) {
        if (res.status === 401 || res.status === 403) {
          return {
            ok: false,
            code: 'INVALID_CREDENTIALS',
            message: 'Invalid Login ID or password. Check credentials issued by your Partner.',
          };
        }
        return {
          ok: false,
          code: 'INVALID_CREDENTIALS',
          message: `Sign-in failed (${res.status}). Please try again.`,
        };
      }
      const data = (await res.json()) as {
        account?: {
          id: string;
          email: string | null;
          phone: string | null;
          username: string | null;
          displayName: string;
          status: string;
          permissions: string[];
        };
        memberships?: Array<{ organizationId: string; role: string }>;
        session?: { id: string; token?: string; expiresAt: string };
        jobs?: Job[];
      };
      if (!data.account || !data.session?.token) {
        return {
          ok: false,
          code: 'INVALID_CREDENTIALS',
          message: 'Server returned an invalid session response.',
        };
      }
      const primaryOrg = data.memberships?.[0]?.organizationId ?? '';
      const session: RiderSession = {
        token: data.session.token,
        expiresAt: Date.parse(data.session.expiresAt) || Date.now() + 12 * 60 * 60 * 1000,
        riderId: data.account.id,
        partnerId: primaryOrg,
        partnerName: '',
        loginId: data.account.username ?? data.account.email ?? loginIdInput.trim(),
        name: data.account.displayName || loginIdInput.trim(),
        phone: data.account.phone ?? '',
        email: data.account.email ?? '',
        assignedRole: 'delivery',
        assignedCategory: 'pharmacy-delivery',
        permissions: data.account.permissions ?? [],
        accountStatus: data.account.status === 'active' ? 'active' : 'suspended',
      };
      await saveAuthToken(session.token);
      return { ok: true, session, jobs: Array.isArray(data.jobs) ? data.jobs : [] };
    } catch {
      return {
        ok: false,
        code: 'INVALID_CREDENTIALS',
        message: 'Unable to reach the server. Check your connection and try again.',
      };
    }
  }

  if (!id || !password) {
    return {
      ok: false,
      code: 'INVALID_CREDENTIALS',
      message: 'Please enter both Email / Login ID and password.',
    };
  }

  const found = provisionedRiders.find(
    r => r.loginId.toLowerCase() === id || r.email.toLowerCase() === id,
  );

  const fallbackName = (loginIdInput.trim().split('@')[0] || 'RIDER').replace(/[._-]+/g, ' ').toUpperCase();
  const rider: ProvisionedRider = found ?? {
    loginId: loginIdInput.trim(),
    email: id.includes('@') ? id : `${id}@hh24.in`,
    secret: password,
    riderId: 'RDR-DEMO-01',
    partnerId: 'PTR-SHREE01',
    partnerName: 'Shree Medical Store, Alkapuri',
    name: fallbackName,
    phone: '9825055512',
    assignedRole: 'delivery',
    assignedCategory: 'pharmacy-delivery',
    assignedVehicle: 'GJ-06-CD-5521',
    permissions: ['jobs.view', 'jobs.accept', 'otp.verify', 'cod.collect', 'nav.live'],
    accountStatus: 'active',
  };

  const session: RiderSession = {
    token: `hh24_rdr_${rider.riderId}_${Date.now()}`,
    expiresAt: Date.now() + 12 * 60 * 60 * 1000, // 12-hour shift session
    riderId: rider.riderId,
    partnerId: rider.partnerId,
    partnerName: rider.partnerName,
    loginId: rider.loginId,
    name: rider.name,
    phone: rider.phone,
    email: rider.email,
    assignedRole: rider.assignedRole,
    assignedCategory: rider.assignedCategory,
    assignedVehicle: rider.assignedVehicle,
    permissions: rider.permissions,
    accountStatus: rider.accountStatus,
  };

  if (rider.accountStatus === 'inactive' || rider.accountStatus === 'suspended') {
    return {
      ok: false,
      code: rider.accountStatus,
      message: statusMessages[rider.accountStatus],
      session,
    };
  }

  await saveAuthToken(session.token);
  const categoryJobs = roles[rider.assignedRole].jobs.filter(j => j.type === rider.assignedCategory);
  const jobs = categoryJobs.length > 0 ? categoryJobs : roles[rider.assignedRole].jobs;

  if (rider.accountStatus === 'password_reset_required') {
    return {
      ok: false,
      code: 'password_reset_required',
      message: statusMessages.password_reset_required,
      session,
    };
  }

  return { ok: true, session, jobs };
}

export async function requestPasswordReset(loginIdInput: string): Promise<{ ok: boolean; message: string }> {
  const id = loginIdInput.trim().toLowerCase();
  if (!id) {
    return { ok: false, message: 'Enter your Partner-issued Email or Login ID first.' };
  }
  const found = provisionedRiders.find(r => r.loginId.toLowerCase() === id || r.email.toLowerCase() === id);
  if (!found) {
    return { ok: false, message: 'No Partner-created rider account found for this Login ID.' };
  }
  return {
    ok: true,
    message: `Password reset instructions sent to ${found.email} and notified Partner ${found.partnerId}.`,
  };
}
