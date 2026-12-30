export const ADMIN_STAFF_ROLES = [
  'super_admin',
  'verification',
  'operations',
  'care_concierge',
  'finance',
  'content',
  'support',
] as const;
export type AdminStaffRole = (typeof ADMIN_STAFF_ROLES)[number];

export const ORG_ROLES = [
  'owner',
  'manager',
  'staff',
  'practitioner',
  'pharmacist',
  'lab_staff',
] as const;
export type OrgRole = (typeof ORG_ROLES)[number];

export const PERMISSIONS = [
  'staff.read',
  'staff.manage',
  'audit.read',
  'verification.read',
  'verification.review',
  'providers.read',
  'providers.suspend',
  'catalog.read',
  'catalog.manage',
  'bookings.read',
  'bookings.manage',
  'trips.read',
  'trips.dispatch',
  'concierge.manage',
  'finance.read',
  'finance.manage',
  'disputes.read',
  'disputes.resolve',
  'support.read',
  'support.manage',
  'content.read',
  'content.manage',
  'patients.read',
  'privacy.manage',
  'reports.read',
  'reports.export',
  'settings.manage',
] as const;
export type Permission = (typeof PERMISSIONS)[number];

const PERMISSION_SET = new Set<string>(PERMISSIONS);

export function isKnownPermission(value: string): value is Permission {
  return PERMISSION_SET.has(value);
}

// Explicit deny-by-default mapping per admin role. Super admin does not bypass clinical grants or ledger invariants.
export const DEFAULT_ROLE_PERMISSIONS: Record<AdminStaffRole, readonly Permission[]> = {
  super_admin: [
    'staff.read',
    'staff.manage',
    'audit.read',
    'verification.read',
    'verification.review',
    'providers.read',
    'providers.suspend',
    'catalog.read',
    'catalog.manage',
    'bookings.read',
    'bookings.manage',
    'trips.read',
    'trips.dispatch',
    'concierge.manage',
    'finance.read',
    'finance.manage',
    'disputes.read',
    'disputes.resolve',
    'support.read',
    'support.manage',
    'content.read',
    'content.manage',
    'patients.read',
    'privacy.manage',
    'reports.read',
    'reports.export',
    'settings.manage',
  ],
  verification: ['verification.read', 'verification.review', 'providers.read', 'audit.read'],
  operations: [
    'providers.read',
    'providers.suspend',
    'catalog.read',
    'bookings.read',
    'bookings.manage',
    'trips.read',
    'trips.dispatch',
    'reports.read',
  ],
  care_concierge: ['bookings.read', 'concierge.manage', 'patients.read', 'support.read'],
  finance: ['finance.read', 'finance.manage', 'disputes.read', 'reports.read', 'reports.export'],
  content: ['content.read', 'content.manage', 'catalog.read'],
  support: ['support.read', 'support.manage', 'disputes.read', 'disputes.resolve', 'bookings.read'],
};
