import { useEffect, useMemo, useRef, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowLeftRight,
  Bell,
  Boxes,
  Building2,
  Calendar,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  ReceiptIndianRupee,
  Search,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react';
import StockWiseLogo from '../components/brand/StockWiseLogo';
import { useAuth } from '../hooks/useAuth';

const ADMIN_NAV_ITEMS = [
  { to: '/admin', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/admin/users', label: 'User Management', icon: Users },
  { to: '/admin/businesses', label: 'Business Management', icon: Building2 },
  { to: '/admin/inventory', label: 'Inventory Monitoring', icon: Boxes },
  { to: '/admin/products', label: 'Products', icon: Package },
  { to: '/admin/sales', label: 'Sales & Billing', icon: ReceiptIndianRupee },
  { to: '/admin/transfers', label: 'Stock Transfers', icon: ArrowLeftRight },
  { to: '/admin/notifications', label: 'Notifications', icon: Bell },
];

const ROUTE_TITLES = {
  '/admin': 'Platform Dashboard',
  '/admin/users': 'User Management',
  '/admin/businesses': 'Business Management',
  '/admin/inventory': 'Inventory Monitoring',
  '/admin/products': 'Global Products',
  '/admin/sales': 'Sales & Billing Monitor',
  '/admin/transfers': 'Stock Transfers Monitor',
  '/admin/notifications': 'Platform Notifications & Announcements',
};

function AdminLayout() {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const profileRef = useRef(null);

  const pageTitle = useMemo(() => {
    if (location.pathname.startsWith('/admin/users/')) {
      return 'User & Business Profile';
    }
    return ROUTE_TITLES[location.pathname] || 'Admin Console';
  }, [location.pathname]);

  const currentDateLabel = useMemo(
    () =>
      new Intl.DateTimeFormat('en-IN', {
        weekday: 'short',
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      }).format(new Date()),
    []
  );

  const userInitials = useMemo(() => {
    if (!user?.fullName) return 'AD';
    return user.fullName
      .split(' ')
      .map((part) => part[0])
      .join('')
      .slice(0, 2)
      .toUpperCase();
  }, [user?.fullName]);

  useEffect(() => {
    setDrawerOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    function handleKeyDown(event) {
      if (event.key === 'Escape') {
        setDrawerOpen(false);
        setProfileOpen(false);
      }
    }

    function handleClickOutside(event) {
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

  const handleGlobalSearch = (event) => {
    event.preventDefault();
    const trimmed = searchTerm.trim();
    if (!trimmed) return;
    if (location.pathname.includes('/inventory') || location.pathname.includes('/products')) {
      navigate(`/admin/inventory?search=${encodeURIComponent(trimmed)}`);
    } else {
      navigate(`/admin/users?search=${encodeURIComponent(trimmed)}`);
    }
  };

  const handleLogout = async () => {
    await logout();
    navigate('/admin/login', { replace: true });
  };

  const renderNavLinks = (collapsed = false) => (
    <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4" aria-label="Admin navigation">
      {ADMIN_NAV_ITEMS.map((item) => {
        const Icon = item.icon;
        return (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            title={collapsed ? item.label : undefined}
            className={({ isActive }) =>
              `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${
                isActive
                  ? 'bg-white text-sw-forest shadow-sm'
                  : 'text-white/85 hover:bg-white/10 hover:text-white'
              } ${collapsed ? 'justify-center px-2' : ''}`
            }
          >
            <Icon className="h-4 w-4 shrink-0" />
            {!collapsed && <span className="truncate">{item.label}</span>}
          </NavLink>
        );
      })}
    </nav>
  );

  return (
    <div className="min-h-screen bg-sw-bg text-sw-charcoal flex">
      {/* Desktop Sidebar */}
      <aside
        className={`hidden lg:flex lg:flex-col lg:shrink-0 bg-sw-forest text-white transition-all duration-200 ${
          sidebarCollapsed ? 'lg:w-20' : 'lg:w-64'
        }`}
      >
        <div className="flex h-16 items-center justify-between border-b border-white/10 px-4">
          {sidebarCollapsed ? (
            <div className="mx-auto">
              <StockWiseLogo showText={false} size="sm" variant="dark" />
            </div>
          ) : (
            <div className="flex items-center gap-2 min-w-0">
              <StockWiseLogo size="sm" variant="dark" />
              <span className="rounded-md bg-[#D5FF58] px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-[#063D24]">
                Admin
              </span>
            </div>
          )}
          {!sidebarCollapsed && (
            <button
              type="button"
              onClick={() => setSidebarCollapsed(true)}
              className="rounded-lg p-1.5 text-white/75 hover:bg-white/10 hover:text-white"
              aria-label="Collapse sidebar"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
          )}
        </div>

        {sidebarCollapsed && (
          <div className="flex justify-center border-b border-white/10 py-2">
            <button
              type="button"
              onClick={() => setSidebarCollapsed(false)}
              className="rounded-lg p-1.5 text-white/75 hover:bg-white/10 hover:text-white"
              aria-label="Expand sidebar"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        )}

        {renderNavLinks(sidebarCollapsed)}

        <div className="border-t border-white/10 p-3">
          <button
            type="button"
            onClick={handleLogout}
            title={sidebarCollapsed ? 'Logout' : undefined}
            className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-white/85 transition-colors hover:bg-white/10 hover:text-white ${
              sidebarCollapsed ? 'justify-center px-2' : ''
            }`}
          >
            <LogOut className="h-4 w-4 shrink-0" />
            {!sidebarCollapsed && <span>Logout</span>}
          </button>
        </div>
      </aside>

      {/* Mobile/Tablet Drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/40"
            onClick={() => setDrawerOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 flex w-72 max-w-[85vw] flex-col bg-sw-forest text-white shadow-xl">
            <div className="flex h-16 items-center justify-between border-b border-white/10 px-4">
              <div className="flex items-center gap-2">
                <StockWiseLogo size="sm" variant="dark" />
                <span className="rounded-md bg-[#D5FF58] px-1.5 py-0.5 text-[10px] font-bold uppercase text-[#063D24]">
                  Admin
                </span>
              </div>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                className="rounded-lg p-1.5 text-white/80 hover:bg-white/10"
                aria-label="Close navigation menu"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            {renderNavLinks(false)}
            <div className="border-t border-white/10 p-3">
              <button
                type="button"
                onClick={handleLogout}
                className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-white/85 hover:bg-white/10 hover:text-white"
              >
                <LogOut className="h-4 w-4 shrink-0" />
                <span>Logout</span>
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Shell */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-sw-border bg-white px-4 sm:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              className="rounded-lg p-2 text-sw-charcoal hover:bg-sw-bg lg:hidden"
              aria-label="Open navigation menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="truncate text-base font-bold text-sw-charcoal sm:text-lg">
                  {pageTitle}
                </h1>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <form
              onSubmit={handleGlobalSearch}
              className="hidden md:flex items-center rounded-xl border border-sw-border bg-sw-bg px-3 py-1.5 focus-within:border-sw-forest"
            >
              <Search className="mr-2 h-4 w-4 text-sw-muted" />
              <input
                type="search"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search users or products..."
                className="w-44 bg-transparent text-sm text-sw-charcoal placeholder:text-sw-muted focus:outline-none xl:w-64"
              />
            </form>

            <div className="hidden xl:inline-flex items-center gap-1.5 rounded-xl border border-sw-border bg-sw-bg px-3 py-1.5 text-xs font-medium text-sw-muted">
              <Calendar className="h-3.5 w-3.5 text-sw-forest" />
              <span>{currentDateLabel}</span>
            </div>

            <button
              type="button"
              onClick={() => navigate('/admin/notifications')}
              className="relative rounded-xl border border-sw-border bg-white p-2 text-sw-charcoal hover:bg-sw-bg"
              aria-label="Platform notifications"
            >
              <Bell className="h-4 w-4" />
            </button>

            <div className="relative" ref={profileRef}>
              <button
                type="button"
                onClick={() => setProfileOpen((prev) => !prev)}
                className="flex items-center gap-2 rounded-xl border border-sw-border bg-white px-2.5 py-1.5 text-left hover:bg-sw-bg"
              >
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-sw-forest text-xs font-bold text-white">
                  {userInitials}
                </span>
                <div className="hidden sm:block leading-tight">
                  <div className="max-w-[120px] truncate text-xs font-semibold text-sw-charcoal">
                    {user?.fullName || 'Administrator'}
                  </div>
                  <div className="flex items-center gap-1 text-[10px] font-medium text-sw-forest">
                    <ShieldCheck className="h-3 w-3" />
                    ADMIN
                  </div>
                </div>
                <ChevronDown className="h-3.5 w-3.5 text-sw-muted" />
              </button>

              {profileOpen && (
                <div className="absolute right-0 mt-2 w-56 rounded-2xl border border-sw-border bg-white p-2 shadow-lg z-40">
                  <div className="border-b border-sw-border px-3 py-2">
                    <p className="truncate text-sm font-semibold text-sw-charcoal">
                      {user?.fullName}
                    </p>
                    <p className="truncate text-xs text-sw-muted">{user?.email}</p>
                  </div>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="mt-1 flex w-full items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium text-red-600 hover:bg-red-50"
                  >
                    <LogOut className="h-4 w-4" />
                    Logout
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 overflow-x-hidden">
          <div className="mx-auto max-w-7xl space-y-6">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}

export default AdminLayout;

