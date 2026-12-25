import {
  LayoutDashboard,
  Boxes,
  ShoppingBag,
  ShieldAlert,
  Sparkles,
  Store,
  ArrowLeftRight,
  BarChart3,
  Receipt,
  Settings,
} from 'lucide-react';
import { ROLES } from './roles';

export const SIDEBAR_NAV_ITEMS = [
  {
    to: '/',
    labelKey: 'nav.dashboard.label',
    titleKey: 'nav.dashboard.title',
    icon: LayoutDashboard,
    end: true,
    roles: [
      ROLES.BUSINESS_MANAGER,
      ROLES.RECEIVING_BUSINESS,
      ROLES.RECOVERY_ORGANIZATION,
    ],
  },
  {
    to: '/inventory',
    labelKey: 'nav.inventory.label',
    titleKey: 'nav.inventory.title',
    icon: Boxes,
    roles: [ROLES.BUSINESS_MANAGER],
  },
  {
    to: '/sales',
    labelKey: 'nav.sales.label',
    titleKey: 'nav.sales.title',
    icon: ShoppingBag,
    roles: [ROLES.BUSINESS_MANAGER],
  },
  {
    to: '/pos',
    labelKey: 'nav.pos.label',
    titleKey: 'nav.pos.title',
    icon: Receipt,
    roles: [ROLES.BUSINESS_MANAGER],
  },
  {
    to: '/risk-analysis',
    labelKey: 'nav.riskAnalysis.label',
    titleKey: 'nav.riskAnalysis.title',
    icon: ShieldAlert,
    roles: [ROLES.BUSINESS_MANAGER],
  },
  {
    to: '/recommendations',
    labelKey: 'nav.recommendations.label',
    titleKey: 'nav.recommendations.title',
    icon: Sparkles,
    roles: [ROLES.BUSINESS_MANAGER],
  },
  {
    to: '/marketplace',
    labelKey: 'nav.marketplace.label',
    titleKey: 'nav.marketplace.title',
    icon: Store,
    roles: [
      ROLES.BUSINESS_MANAGER,
      ROLES.RECEIVING_BUSINESS,
      ROLES.RECOVERY_ORGANIZATION,
    ],
  },
  {
    to: '/transfers',
    labelKey: 'nav.transfers.label',
    titleKey: 'nav.transfers.title',
    icon: ArrowLeftRight,
    roles: [
      ROLES.BUSINESS_MANAGER,
      ROLES.RECEIVING_BUSINESS,
      ROLES.RECOVERY_ORGANIZATION,
    ],
  },
  {
    to: '/analytics',
    labelKey: 'nav.analytics.label',
    titleKey: 'nav.analytics.title',
    icon: BarChart3,
    roles: [ROLES.BUSINESS_MANAGER, ROLES.RECOVERY_ORGANIZATION],
  },
  {
    to: '/settings',
    labelKey: 'nav.settings.label',
    titleKey: 'nav.settings.title',
    icon: Settings,
    roles: [
      ROLES.BUSINESS_MANAGER,
      ROLES.RECEIVING_BUSINESS,
      ROLES.RECOVERY_ORGANIZATION,
    ],
  },
];

const EXTRA_ROUTE_META = [
  {
    to: '/movements',
    labelKey: 'nav.movements.label',
    titleKey: 'nav.movements.title',
  },
  {
    to: '/notifications',
    labelKey: 'nav.notifications.label',
    titleKey: 'nav.notifications.title',
  },
  {
    to: '/dashboard',
    end: true,
    labelKey: 'nav.dashboard.label',
    titleKey: 'nav.dashboard.title',
  },
  {
    to: '/profile',
    labelKey: 'nav.profile.label',
    titleKey: 'nav.profile.title',
  },
  {
    to: '/unauthorized',
    labelKey: 'nav.unauthorized.label',
    titleKey: 'nav.unauthorized.title',
  },
];

export function getRouteMeta(pathname) {
  const match = [...SIDEBAR_NAV_ITEMS, ...EXTRA_ROUTE_META].find((item) =>
    item.end ? pathname === item.to : pathname.startsWith(item.to)
  );
  return (
    match || {
      to: pathname,
      labelKey: 'nav.notFound.label',
      titleKey: 'nav.notFound.title',
    }
  );
}
