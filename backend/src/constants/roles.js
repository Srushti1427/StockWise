export const ROLES = {
  BUSINESS_MANAGER: 'BUSINESS_MANAGER',
  RECEIVING_BUSINESS: 'RECEIVING_BUSINESS',
  RECOVERY_ORGANIZATION: 'RECOVERY_ORGANIZATION',
  ADMIN: 'ADMIN',
};

export const ALLOWED_ROLES = Object.values(ROLES);

export const PUBLIC_REGISTER_ROLES = [
  ROLES.BUSINESS_MANAGER,
  ROLES.RECEIVING_BUSINESS,
  ROLES.RECOVERY_ORGANIZATION,
];

export const ACCOUNT_STATUSES = {
  ACTIVE: 'ACTIVE',
  SUSPENDED: 'SUSPENDED',
  PENDING: 'PENDING',
};

export const ROLE_PERMISSIONS = {
  [ROLES.BUSINESS_MANAGER]: [
    'inventory:manage_own',
    'sales:record',
    'analytics:view_own',
    'surplus:create_listing',
    'transfers:manage_incoming',
  ],
  [ROLES.RECEIVING_BUSINESS]: [
    'surplus:browse',
    'surplus:request',
    'transfers:view_own',
    'transfers:confirm_received',
  ],
  [ROLES.RECOVERY_ORGANIZATION]: [
    'donations:browse',
    'donations:request',
    'donations:confirm_collection',
    'donations:view_history',
  ],
  [ROLES.ADMIN]: [
    'admin:dashboard',
    'admin:users',
    'admin:inventory',
    'admin:sales',
    'admin:transfers',
    'admin:notifications',
  ],
};
