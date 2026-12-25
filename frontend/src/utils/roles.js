export const ROLES = {
  BUSINESS_MANAGER: 'BUSINESS_MANAGER',
  RECEIVING_BUSINESS: 'RECEIVING_BUSINESS',
  RECOVERY_ORGANIZATION: 'RECOVERY_ORGANIZATION',
  ADMIN: 'ADMIN',
};

export const ROLE_OPTIONS = [
  {
    value: ROLES.BUSINESS_MANAGER,
    label: 'Business Manager',
    shortLabel: 'Business Manager',
    description:
      'Manage products & batches, record daily sales, view expiry risk analysis, and list surplus stock.',
    permissions: [
      'Manage own products and batches',
      'Record daily sales & monitor velocity',
      'View inventory risk & analytics',
      'Create surplus listings & manage incoming requests',
    ],
  },
  {
    value: ROLES.RECEIVING_BUSINESS,
    label: 'Receiving Business',
    shortLabel: 'Receiving Business',
    description:
      'Browse eligible surplus inventory listings, request available stock, and confirm received transfers.',
    permissions: [
      'Browse eligible surplus listings',
      'Request available surplus stock',
      'View own transfer requests',
      'Confirm received transfers',
    ],
  },
  {
    value: ROLES.RECOVERY_ORGANIZATION,
    label: 'Recovery Organization',
    shortLabel: 'Recovery Org',
    description:
      'Browse eligible donation listings, request donations, confirm collections, and track donation history.',
    permissions: [
      'Browse eligible donation listings',
      'Request eligible donations',
      'Manage collection & receipt confirmation',
      'View donation recovery history',
    ],
  },
];

export function getRoleMeta(roleValue) {
  if (roleValue === ROLES.ADMIN) {
    return {
      value: ROLES.ADMIN,
      label: 'Platform Administrator',
      shortLabel: 'Admin',
      description:
        'Monitor platform-wide users, businesses, inventory, sales, transfers, audit logs, and system settings.',
      permissions: [
        'Manage users and businesses',
        'Monitor global inventory, sales, and transfers',
        'Send platform announcements and view audit logs',
        'Configure system settings',
      ],
    };
  }
  return (
    ROLE_OPTIONS.find((item) => item.value === roleValue) || {
      value: roleValue,
      label: roleValue || 'Member',
      shortLabel: roleValue || 'Member',
      description: '',
      permissions: [],
    }
  );
}
