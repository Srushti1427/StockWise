import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Lock, Mail, LogIn, AlertCircle } from 'lucide-react';
import StockWiseLogo from '../components/brand/StockWiseLogo';
import { Button, Card, CardContent, Input, LanguageSelector, PasswordInput } from '../components/ui';
import { useAuth } from '../hooks/useAuth';
import { ROLES } from '../utils/roles';

/**
 * StockWise Login page.
 */
function LoginPage() {
  const { t } = useTranslation();
  const { login, isAuthenticated, user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const redirectTo = location.state?.from?.pathname || '/';

  const [form, setForm] = useState({ email: '', password: '' });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  if (isAuthenticated) {
    if (user?.role === ROLES.ADMIN) {
      return <Navigate to="/admin" replace />;
    }
    return <Navigate to={redirectTo} replace />;
  }

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');

    if (!form.email.trim() || !form.password) {
      setError(t('auth.missingCredentials'));
      return;
    }

    setSubmitting(true);
    try {
      await login({
        email: form.email.trim(),
        password: form.password,
      });
      navigate(redirectTo, { replace: true });
    } catch (err) {
      setError(err.message || t('auth.signInFailed'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col justify-center bg-sw-bg px-4 py-10 sm:px-6">
      <div className="mx-auto mb-4 flex w-full max-w-md justify-end">
        <LanguageSelector compact />
      </div>

      <div className="mx-auto w-full max-w-md space-y-6">
        <div className="flex flex-col items-center text-center">
          <StockWiseLogo size="lg" />
          <h1 className="mt-5 text-2xl font-bold tracking-tight text-sw-charcoal">
            {t('auth.signInTitle')}
          </h1>
          <p className="mt-1 text-sm text-sw-muted">
            {t('brand.tagline')}
          </p>
        </div>

        <Card>
          <CardContent className="p-6 sm:p-7">
            <form onSubmit={handleSubmit} className="space-y-4" noValidate>
              {error && (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 rounded-xl border border-sw-danger/30 bg-sw-danger/10 p-3 text-sm text-sw-danger"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              <Input
                label={t('auth.emailLabel')}
                type="email"
                autoComplete="email"
                placeholder={t('auth.emailPlaceholder')}
                value={form.email}
                onChange={(e) => setForm((prev) => ({ ...prev, email: e.target.value }))}
                leftIcon={<Mail className="h-4 w-4" />}
                required
              />

              <PasswordInput
                label={t('auth.passwordLabel')}
                autoComplete="current-password"
                placeholder={t('auth.passwordPlaceholder')}
                value={form.password}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, password: e.target.value }))
                }
                leftIcon={<Lock className="h-4 w-4" />}
                required
              />

              <Button
                type="submit"
                variant="primary"
                fullWidth
                loading={submitting}
                leftIcon={<LogIn className="h-4 w-4" />}
              >
                {t('auth.signInButton')}
              </Button>
            </form>

            <div className="mt-6 space-y-2 border-t border-sw-border pt-4 text-center text-sm text-sw-muted">
              <div>
                {t('auth.newToStockWise')}{' '}
                <Link
                  to="/register"
                  className="font-semibold text-sw-forest hover:underline"
                >
                  {t('auth.createAccountLink')}
                </Link>
              </div>
              <div className="text-xs">
                <Link
                  to="/admin/login"
                  className="font-medium text-sw-muted hover:text-sw-forest hover:underline"
                >
                  Platform Admin Sign In
                </Link>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

export default LoginPage;
