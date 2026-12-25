import { Navigate, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Loading } from '../ui';
import { useAuth } from '../../hooks/useAuth';

/**
 * Protects routes by authentication status and optional allowedRoles.
 */
function ProtectedRoute({ children, allowedRoles = [] }) {
  const { t } = useTranslation();
  const { isAuthenticated, loading, hasRole } = useAuth();
  const location = useLocation();

  if (loading) {
    return <Loading fullScreen label={t('common.verifyingSession')} />;
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (allowedRoles.length > 0 && !hasRole(allowedRoles)) {
    return <Navigate to="/unauthorized" replace />;
  }

  return children;
}

export default ProtectedRoute;
