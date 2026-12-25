import { Suspense, lazy } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from '../context/AuthContext';
import { NotificationProvider } from '../context/NotificationContext';
import { useAuth } from '../hooks/useAuth';
import { Loading } from '../components/ui';
import ProtectedRoute from '../components/auth/ProtectedRoute';
import MainLayout from '../layouts/MainLayout';
import AdminLayout from '../layouts/AdminLayout';
import LandingPage from '../pages/LandingPage';
import DashboardPage from '../pages/DashboardPage';
import LoginPage from '../pages/LoginPage';
import AdminLoginPage from '../pages/admin/AdminLoginPage';
import RegisterPage from '../pages/RegisterPage';
import ProfilePage from '../pages/ProfilePage';
import UnauthorizedPage from '../pages/UnauthorizedPage';
import InventoryListPage from '../pages/InventoryListPage';
import ProductFormPage from '../pages/ProductFormPage';
import ProductDetailPage from '../pages/ProductDetailPage';
import BatchDetailPage from '../pages/BatchDetailPage';
import SalesPage from '../pages/SalesPage';
import SalesHistoryPage from '../pages/SalesHistoryPage';
import StockMovementsPage from '../pages/StockMovementsPage';
import ListingDetailPage from '../pages/ListingDetailPage';
import CreateListingPage from '../pages/CreateListingPage';
import MyListingsPage from '../pages/MyListingsPage';
import TransfersPage from '../pages/TransfersPage';
import TransferDetailPage from '../pages/TransferDetailPage';
import SettingsPage from '../pages/SettingsPage';
import NotificationsPage from '../pages/NotificationsPage';
import NotFoundPage from '../pages/NotFoundPage';
import { ROLES } from '../utils/roles';

const PosBillingPage = lazy(() => import('../pages/PosBillingPage'));
const RiskAnalysisPage = lazy(() => import('../pages/RiskAnalysisPage'));
const RecommendationsPage = lazy(() => import('../pages/RecommendationsPage'));
const MarketplacePage = lazy(() => import('../pages/MarketplacePage'));
const AnalyticsPage = lazy(() => import('../pages/AnalyticsPage'));

const AdminDashboardPage = lazy(() => import('../pages/admin/AdminDashboardPage'));
const AdminUsersPage = lazy(() => import('../pages/admin/AdminUsersPage'));
const AdminUserDetailPage = lazy(() => import('../pages/admin/AdminUserDetailPage'));
const AdminInventoryPage = lazy(() => import('../pages/admin/AdminInventoryPage'));
const AdminSalesBillingPage = lazy(() => import('../pages/admin/AdminSalesBillingPage'));
const AdminTransfersPage = lazy(() => import('../pages/admin/AdminTransfersPage'));
const AdminNotificationsPage = lazy(() => import('../pages/admin/AdminNotificationsPage'));

/**
 * Serves the public LandingPage at `/` for visitors, and the authenticated
 * Dashboard inside MainLayout for signed-in users without breaking existing routes.
 */
function HomeGate() {
  const { isAuthenticated, loading, user } = useAuth();
  if (loading) {
    return <Loading fullScreen />;
  }
  if (!isAuthenticated) {
    return <LandingPage />;
  }
  if (user?.role === ROLES.ADMIN) {
    return <Navigate to="/admin" replace />;
  }
  return <MainLayout />;
}

/**
 * Application router configuration with authentication and role-based access control.
 */
function AppRoutes() {
  return (
    <AuthProvider>
      <NotificationProvider>
        <BrowserRouter>
        <Suspense fallback={<Loading fullScreen />}>
        <Routes>
          {/* Public Auth & Landing Routes */}
          <Route path="/welcome" element={<LandingPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/admin/login" element={<AdminLoginPage />} />
          <Route path="/register" element={<RegisterPage />} />

          {/* Admin Console Routes (Strictly ADMIN role only) */}
          <Route
            path="/admin"
            element={
              <ProtectedRoute allowedRoles={[ROLES.ADMIN]}>
                <AdminLayout />
              </ProtectedRoute>
            }
          >
            <Route index element={<AdminDashboardPage />} />
            <Route path="users" element={<AdminUsersPage />} />
            <Route path="users/:id" element={<AdminUserDetailPage />} />
            <Route path="businesses" element={<AdminUsersPage businessesOnly />} />
            <Route path="inventory" element={<AdminInventoryPage />} />
            <Route path="products" element={<AdminInventoryPage productsView />} />
            <Route path="sales" element={<AdminSalesBillingPage />} />
            <Route path="transfers" element={<AdminTransfersPage />} />
            <Route path="notifications" element={<AdminNotificationsPage />} />
          </Route>

          {/* Root route: LandingPage for visitors, Dashboard for signed-in users */}
          <Route path="/" element={<HomeGate />}>
            <Route index element={<DashboardPage />} />
          </Route>

          {/* Protected Application Routes */}
          <Route
            element={
              <ProtectedRoute>
                <MainLayout />
              </ProtectedRoute>
            }
          >
            <Route
              path="/dashboard"
              element={
                <ProtectedRoute
                  allowedRoles={[
                    ROLES.BUSINESS_MANAGER,
                    ROLES.RECEIVING_BUSINESS,
                    ROLES.RECOVERY_ORGANIZATION,
                  ]}
                >
                  <DashboardPage />
                </ProtectedRoute>
              }
            />
            <Route path="/profile" element={<ProfilePage />} />
            <Route path="/notifications" element={<NotificationsPage />} />
            <Route path="/unauthorized" element={<UnauthorizedPage />} />

            <Route
              path="/inventory"
              element={
                <ProtectedRoute allowedRoles={[ROLES.BUSINESS_MANAGER]}>
                  <InventoryListPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/inventory/new"
              element={
                <ProtectedRoute allowedRoles={[ROLES.BUSINESS_MANAGER]}>
                  <ProductFormPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/inventory/:id/edit"
              element={
                <ProtectedRoute allowedRoles={[ROLES.BUSINESS_MANAGER]}>
                  <ProductFormPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/inventory/batches/:batchId"
              element={
                <ProtectedRoute allowedRoles={[ROLES.BUSINESS_MANAGER]}>
                  <BatchDetailPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/inventory/:id"
              element={
                <ProtectedRoute allowedRoles={[ROLES.BUSINESS_MANAGER]}>
                  <ProductDetailPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/sales"
              element={
                <ProtectedRoute allowedRoles={[ROLES.BUSINESS_MANAGER]}>
                  <SalesPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/sales/history"
              element={
                <ProtectedRoute allowedRoles={[ROLES.BUSINESS_MANAGER]}>
                  <SalesHistoryPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/pos"
              element={
                <ProtectedRoute allowedRoles={[ROLES.BUSINESS_MANAGER]}>
                  <PosBillingPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/movements"
              element={
                <ProtectedRoute allowedRoles={[ROLES.BUSINESS_MANAGER]}>
                  <StockMovementsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/risk-analysis"
              element={
                <ProtectedRoute allowedRoles={[ROLES.BUSINESS_MANAGER]}>
                  <RiskAnalysisPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/recommendations"
              element={
                <ProtectedRoute allowedRoles={[ROLES.BUSINESS_MANAGER]}>
                  <RecommendationsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/marketplace"
              element={
                <ProtectedRoute
                  allowedRoles={[
                    ROLES.BUSINESS_MANAGER,
                    ROLES.RECEIVING_BUSINESS,
                    ROLES.RECOVERY_ORGANIZATION,
                  ]}
                >
                  <MarketplacePage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/marketplace/new"
              element={
                <ProtectedRoute allowedRoles={[ROLES.BUSINESS_MANAGER]}>
                  <CreateListingPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/marketplace/my-listings"
              element={
                <ProtectedRoute allowedRoles={[ROLES.BUSINESS_MANAGER]}>
                  <MyListingsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/marketplace/:id"
              element={
                <ProtectedRoute
                  allowedRoles={[
                    ROLES.BUSINESS_MANAGER,
                    ROLES.RECEIVING_BUSINESS,
                    ROLES.RECOVERY_ORGANIZATION,
                  ]}
                >
                  <ListingDetailPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/transfers"
              element={
                <ProtectedRoute
                  allowedRoles={[
                    ROLES.BUSINESS_MANAGER,
                    ROLES.RECEIVING_BUSINESS,
                    ROLES.RECOVERY_ORGANIZATION,
                  ]}
                >
                  <TransfersPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/transfers/:id"
              element={
                <ProtectedRoute
                  allowedRoles={[
                    ROLES.BUSINESS_MANAGER,
                    ROLES.RECEIVING_BUSINESS,
                    ROLES.RECOVERY_ORGANIZATION,
                  ]}
                >
                  <TransferDetailPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/analytics"
              element={
                <ProtectedRoute
                  allowedRoles={[
                    ROLES.BUSINESS_MANAGER,
                    ROLES.RECOVERY_ORGANIZATION,
                  ]}
                >
                  <AnalyticsPage />
                </ProtectedRoute>
              }
            />
            <Route path="/settings" element={<SettingsPage />} />
            <Route path="*" element={<NotFoundPage />} />
          </Route>
        </Routes>
        </Suspense>
      </BrowserRouter>
      </NotificationProvider>
    </AuthProvider>
  );
}

export default AppRoutes;
