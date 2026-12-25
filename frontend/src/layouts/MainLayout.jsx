import { useEffect, useMemo, useRef, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  Bell,
  Check,
  CheckCheck,
  ChevronLeft,
  ChevronRight,
  LogOut,
  Menu,
  Search,
  Settings,
  Trash2,
  User,
  X,
} from 'lucide-react';
import StockWiseLogo from '../components/brand/StockWiseLogo';
import LanguageSelector from '../components/ui/LanguageSelector';
import { useAuth } from '../hooks/useAuth';
import { useNotifications } from '../context/NotificationContext';
import { getRouteMeta, SIDEBAR_NAV_ITEMS } from '../utils/navigation';

/**
 * Responsive SaaS dashboard layout with deep forest-green sidebar,
 * role-filtered navigation, header language selector, collapsible mobile/tablet drawer, and profile menu.
 */
function MainLayout() {
  const { t } = useTranslation();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [globalSearch, setGlobalSearch] = useState('');

  const { user, logout } = useAuth();
  const {
    notifications,
    unreadCount,
    markAsRead,
    markAllAsRead,
    removeNotification,
    refreshNotifications,
  } = useNotifications();
  const location = useLocation();
  const navigate = useNavigate();
  const notifRef = useRef(null);
  const profileRef = useRef(null);

  const routeMeta = getRouteMeta(location.pathname);
  const roleShortLabel = user?.role
    ? t(`roles.${user.role}.shortLabel`, { defaultValue: user.role })
    : '';

  const visibleNavItems = useMemo(() => {
    if (!user?.role) return SIDEBAR_NAV_ITEMS;
    return SIDEBAR_NAV_ITEMS.filter(
      (item) => !item.roles || item.roles.includes(user.role)
    );
  }, [user?.role]);

  const userInitials = useMemo(() => {
    if (!user?.fullName) return 'SW';
    return user.fullName
      .split(' ')
      .map((part) => part[0])
      .join('')
      .slice(0, 2)
      .toUpperCase();
  }, [user?.fullName]);

  useEffect(() => {
    function handleKeyDown(event) {
      if (event.key === 'Escape') {
        setDrawerOpen(false);
        setNotifOpen(false);
        setProfileOpen(false);
      }
    }

    function handleClickOutside(event) {
      if (notifRef.current && !notifRef.current.contains(event.target)) {
        setNotifOpen(false);
      }
      if (profileRef.current && !profileRef.current.contains(event.target)) {
        setProfileOpen(false);
      }
    }

    window.addEventListener('keydown', handleKeyDown);
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  const closeDrawer = () => setDrawerOpen(false);

  const handleLogout = async () => {
    setProfileOpen(false);
    setDrawerOpen(false);
    await logout();
    navigate('/login', { replace: true });
  };

  const renderSidebarContent = (onNavigate, collapsed = false) => (
    <div className="flex h-full flex-col bg-sw-forest text-white">
      <div
        className={`flex h-16 items-center border-b border-white/10 ${
          collapsed ? 'justify-center px-2' : 'justify-between px-4'
        }`}
      >
        <StockWiseLogo
          showText={!collapsed}
          inverted
          size={collapsed ? 'sm' : 'md'}
        />
        {onNavigate ? (
          <button
            type="button"
            onClick={onNavigate}
            aria-label={t('common.closeMenu')}
            className="flex h-10 w-10 items-center justify-center rounded-xl text-sw-mint hover:bg-sw-deep lg:hidden"
          >
            <X className="h-5 w-5" />
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setSidebarCollapsed((p) => !p)}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="hidden h-8 w-8 items-center justify-center rounded-lg text-sw-mint/80 hover:bg-sw-deep hover:text-white lg:flex"
          >
            {collapsed ? (
              <ChevronRight className="h-4 w-4" />
            ) : (
              <ChevronLeft className="h-4 w-4" />
            )}
          </button>
        )}
      </div>

      <nav
        className="flex-1 space-y-1 overflow-y-auto px-3 py-4"
        aria-label="Primary Navigation"
      >
        {visibleNavItems.map(({ to, labelKey, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            title={collapsed ? t(labelKey) : undefined}
            onClick={onNavigate}
            className={({ isActive }) =>
              [
                'flex min-h-[42px] items-center rounded-xl py-2 text-sm font-medium transition-colors duration-150',
                collapsed ? 'justify-center px-2' : 'gap-3 px-3.5',
                isActive
                  ? 'bg-sw-deep text-white shadow-sm ring-1 ring-sw-sage/40'
                  : 'text-sw-mint/80 hover:bg-sw-deep/60 hover:text-white',
              ].join(' ')
            }
          >
            <Icon className="h-4.5 w-4.5 shrink-0" />
            {!collapsed && <span className="truncate">{t(labelKey)}</span>}
          </NavLink>
        ))}
      </nav>

      {/* Sidebar User Profile & Logout */}
      <div className="border-t border-white/10 p-3">
        <div className="flex items-center gap-3 rounded-xl bg-sw-deep/70 p-2.5">
          <button
            type="button"
            onClick={() => {
              onNavigate?.();
              navigate('/profile');
            }}
            className="flex min-w-0 flex-1 items-center gap-3 text-left"
          >
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-sw-sage text-xs font-bold text-sw-charcoal">
              {userInitials}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-white">
                {user?.fullName || t('header.account')}
              </p>
              <p className="truncate text-[11px] text-sw-mint/75">
                {roleShortLabel}
              </p>
            </div>
          </button>
          <button
            type="button"
            onClick={handleLogout}
            title={t('common.signOut')}
            aria-label={t('common.signOut')}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-sw-mint/80 hover:bg-sw-forest hover:text-white transition-colors"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-sw-bg text-sw-charcoal">
      {/* Desktop Sidebar */}
      <aside
        className={`hidden lg:sticky lg:top-0 lg:flex lg:h-screen lg:shrink-0 lg:flex-col transition-all duration-200 ${
          sidebarCollapsed ? 'lg:w-20' : 'lg:w-64'
        }`}
      >
        {renderSidebarContent(undefined, sidebarCollapsed)}
      </aside>

      {/* Mobile & Tablet Drawer */}
      {drawerOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label={t('common.openMenu')}
        >
          <div
            className="fixed inset-0 bg-sw-charcoal/50 backdrop-blur-[1px]"
            onClick={closeDrawer}
          />
          <div className="relative h-full w-72 max-w-[85vw] shadow-2xl">
            {renderSidebarContent(closeDrawer)}
          </div>
        </div>
      )}

      {/* Main Content Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Navigation Header */}
        <header className="sticky top-0 z-30 border-b border-sw-border bg-white/95 backdrop-blur">
          <div className="flex h-16 items-center justify-between gap-2 px-3 sm:gap-3 sm:px-6 lg:px-8">
            <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
              <button
                type="button"
                onClick={() => setDrawerOpen(true)}
                aria-label={t('common.openMenu')}
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-sw-border text-sw-forest hover:bg-sw-mint lg:hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sw-forest"
              >
                <Menu className="h-5 w-5" />
              </button>

              <div className="min-w-0">
                <nav
                  aria-label="Breadcrumb"
                  className="hidden sm:flex items-center gap-1.5 text-xs text-sw-muted"
                >
                  <span>{t('brand.name')}</span>
                  <ChevronRight className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate font-medium text-sw-forest">
                    {t(routeMeta.labelKey)}
                  </span>
                </nav>
                <h1 className="truncate text-sm sm:text-lg font-bold text-sw-charcoal leading-tight">
                  {t(routeMeta.titleKey)}
                </h1>
              </div>
            </div>

            {/* Right Controls */}
            <div className="flex shrink-0 items-center gap-1.5 sm:gap-2.5">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const q = globalSearch.trim();
                  if (!q) return;
                  const target =
                    user?.role === 'BUSINESS_MANAGER' ? '/inventory' : '/marketplace';
                  navigate(`${target}?search=${encodeURIComponent(q)}`);
                }}
                className="relative hidden xl:block w-56"
              >
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-sw-muted" />
                <input
                  type="search"
                  value={globalSearch}
                  onChange={(e) => setGlobalSearch(e.target.value)}
                  placeholder={t('common.searchPlaceholder')}
                  aria-label={t('common.searchPlaceholder')}
                  className="h-10 w-full rounded-xl border border-sw-border bg-sw-bg/70 pl-9 pr-3 text-sm text-sw-charcoal placeholder:text-sw-muted focus:border-sw-forest focus:bg-white focus:outline-none focus:ring-2 focus:ring-sw-forest/15"
                />
              </form>

              {/* Language Selector */}
              <LanguageSelector compact />

              {/* Notifications Dropdown */}
              <div className="relative" ref={notifRef}>
                <button
                  type="button"
                  onClick={() => {
                    const next = !notifOpen;
                    setNotifOpen(next);
                    setProfileOpen(false);
                    if (next) refreshNotifications();
                  }}
                  aria-label={t('common.notifications')}
                  className="relative flex h-10 w-10 items-center justify-center rounded-xl border border-sw-border bg-white text-sw-charcoal hover:bg-sw-mint/60 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sw-forest"
                >
                  <Bell className="h-4.5 w-4.5" />
                  {unreadCount > 0 && (
                    <span className="absolute -right-1 -top-1 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-sw-orange px-1 text-[10px] font-extrabold text-sw-charcoal ring-2 ring-white">
                      {unreadCount > 99 ? '99+' : unreadCount}
                    </span>
                  )}
                </button>

                {notifOpen && (
                  <div className="fixed left-3 right-3 top-16 z-50 rounded-2xl border border-sw-border bg-white shadow-xl sm:absolute sm:left-auto sm:right-0 sm:top-auto sm:mt-2 sm:w-96">
                    <div className="flex items-center justify-between gap-2 border-b border-sw-border px-4 py-3">
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-bold text-sw-charcoal">
                          {t('common.notifications')}
                        </p>
                        {unreadCount > 0 && (
                          <span className="rounded-full bg-sw-mint px-2 py-0.5 text-[11px] font-semibold text-sw-forest">
                            {unreadCount}
                          </span>
                        )}
                      </div>
                      {unreadCount > 0 && (
                        <button
                          type="button"
                          onClick={markAllAsRead}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-sw-forest hover:underline"
                        >
                          <CheckCheck className="h-3.5 w-3.5" />
                          {t('notifications.markAllRead')}
                        </button>
                      )}
                    </div>

                    <div className="max-h-80 overflow-y-auto divide-y divide-sw-border/60">
                      {notifications.length === 0 ? (
                        <p className="px-4 py-6 text-center text-xs text-sw-muted">
                          {t('notifications.emptyTitle')}
                        </p>
                      ) : (
                        notifications.slice(0, 8).map((item) => (
                          <div
                            key={item._id}
                            className={`flex items-start gap-2.5 px-4 py-3 transition-colors ${
                              item.isRead ? 'bg-white' : 'bg-sw-mint/35'
                            }`}
                          >
                            <button
                              type="button"
                              onClick={async () => {
                                if (!item.isRead) await markAsRead(item._id);
                                setNotifOpen(false);
                                navigate(item.actionUrl || '/');
                              }}
                              className="min-w-0 flex-1 text-left"
                            >
                              <div className="flex items-center gap-1.5">
                                {!item.isRead && (
                                  <span className="h-2 w-2 shrink-0 rounded-full bg-sw-orange" />
                                )}
                                <p className="truncate text-xs font-bold text-sw-charcoal">
                                  {item.title}
                                </p>
                              </div>
                              <p className="mt-0.5 line-clamp-2 text-xs text-sw-muted">
                                {item.description}
                              </p>
                              <p className="mt-1 text-[10px] text-sw-muted">
                                {new Date(item.createdAt).toLocaleString('en-IN')}
                              </p>
                            </button>

                            <div className="flex shrink-0 items-center gap-1">
                              {!item.isRead && (
                                <button
                                  type="button"
                                  onClick={() => markAsRead(item._id)}
                                  title={t('notifications.markRead')}
                                  aria-label={t('notifications.markRead')}
                                  className="rounded-lg p-1 text-sw-forest hover:bg-sw-mint"
                                >
                                  <Check className="h-3.5 w-3.5" />
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => removeNotification(item._id)}
                                title={t('notifications.deleteLabel')}
                                aria-label={t('notifications.deleteLabel')}
                                className="rounded-lg p-1 text-sw-muted hover:bg-sw-danger/10 hover:text-sw-danger"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>
                        ))
                      )}
                    </div>

                    <div className="border-t border-sw-border px-4 py-2.5 text-center">
                      <button
                        type="button"
                        onClick={() => {
                          setNotifOpen(false);
                          navigate('/notifications');
                        }}
                        className="text-xs font-semibold text-sw-forest hover:underline"
                      >
                        {t('notifications.viewAll')}
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* User Profile Menu */}
              <div className="relative" ref={profileRef}>
                <button
                  type="button"
                  onClick={() => {
                    setProfileOpen((prev) => !prev);
                    setNotifOpen(false);
                  }}
                  aria-label={t('common.userProfileMenu')}
                  className="flex h-10 items-center gap-2 rounded-xl border border-sw-border bg-white px-2 sm:px-2.5 hover:bg-sw-mint/60 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sw-forest"
                >
                  <div className="flex h-7 w-7 items-center justify-center rounded-full bg-sw-forest text-xs font-semibold text-white">
                    {userInitials}
                  </div>
                  <span className="hidden md:inline max-w-[120px] truncate text-sm font-medium text-sw-charcoal">
                    {user?.fullName || t('header.account')}
                  </span>
                </button>

                {profileOpen && (
                  <div className="absolute right-0 mt-2 w-56 rounded-2xl border border-sw-border bg-white p-1.5 shadow-xl z-40">
                    <div className="border-b border-sw-border px-3 py-2">
                      <p className="truncate text-xs font-semibold text-sw-charcoal">
                        {user?.fullName}
                      </p>
                      <p className="truncate text-[11px] text-sw-muted">
                        {user?.organizationName}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setProfileOpen(false);
                        navigate('/profile');
                      }}
                      className="mt-1 flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-sm text-sw-charcoal hover:bg-sw-mint/60"
                    >
                      <User className="h-4 w-4 text-sw-muted" />
                      <span>{t('nav.profile.label')}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setProfileOpen(false);
                        navigate('/settings');
                      }}
                      className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-sm text-sw-charcoal hover:bg-sw-mint/60"
                    >
                      <Settings className="h-4 w-4 text-sw-muted" />
                      <span>{t('nav.settings.label')}</span>
                    </button>
                    <div className="my-1 border-t border-sw-border" />
                    <button
                      type="button"
                      onClick={handleLogout}
                      className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-sm text-sw-danger hover:bg-sw-danger/10"
                    >
                      <LogOut className="h-4 w-4" />
                      <span>{t('common.signOut')}</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </header>

        {/* Page Container */}
        <main className="mx-auto w-full max-w-7xl flex-1 p-4 sm:p-6 lg:p-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

export default MainLayout;
