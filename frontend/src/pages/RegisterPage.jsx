import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  AlertCircle,
  Building2,
  CheckCircle2,
  Lock,
  Mail,
  MapPin,
  Phone,
  User,
  UserPlus,
} from 'lucide-react';
import StockWiseLogo from '../components/brand/StockWiseLogo';
import {
  Badge,
  Button,
  Card,
  CardContent,
  Input,
  LanguageSelector,
  PasswordInput,
} from '../components/ui';
import { useAuth } from '../hooks/useAuth';
import { ROLE_OPTIONS, ROLES } from '../utils/roles';

/**
 * StockWise Registration page with interactive Role Selection and Password Visibility Toggle.
 */
function RegisterPage() {
  const { t } = useTranslation();
  const { register, isAuthenticated } = useAuth();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    role: ROLES.BUSINESS_MANAGER,
    fullName: '',
    email: '',
    password: '',
    organizationName: '',
    phone: '',
    city: '',
    state: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});

  if (isAuthenticated) {
    return <Navigate to="/" replace />;
  }

  const updateField = (key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setFieldErrors((prev) => ({ ...prev, [key]: undefined }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');
    setFieldErrors({});

    setSubmitting(true);
    try {
      await register({
        role: form.role,
        fullName: form.fullName.trim(),
        email: form.email.trim(),
        password: form.password,
        organizationName: form.organizationName.trim(),
        contactInfo: {
          phone: form.phone.trim(),
        },
        address: {
          city: form.city.trim(),
          state: form.state.trim(),
        },
      });
      navigate('/', { replace: true });
    } catch (err) {
      if (Array.isArray(err.errors) && err.errors.length > 0) {
        const mapped = {};
        err.errors.forEach((item) => {
          if (item.field) {
            mapped[item.field] = item.message;
          }
        });
        setFieldErrors(mapped);
      }
      setError(err.message || t('auth.registerFailed'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-sw-bg px-4 py-8 sm:px-6 lg:py-12">
      <div className="mx-auto mb-4 flex w-full max-w-3xl justify-end">
        <LanguageSelector compact />
      </div>

      <div className="mx-auto w-full max-w-3xl space-y-6">
        <div className="flex flex-col items-center text-center">
          <StockWiseLogo size="lg" />
          <h1 className="mt-4 text-2xl font-bold tracking-tight text-sw-charcoal">
            {t('auth.registerTitle')}
          </h1>
          <p className="mt-1 text-sm text-sw-muted">
            {t('auth.registerSubtitle')}
          </p>
        </div>

        <Card>
          <CardContent className="p-5 sm:p-8">
            <form onSubmit={handleSubmit} className="space-y-6" noValidate>
              {error && (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 rounded-xl border border-sw-danger/30 bg-sw-danger/10 p-3.5 text-sm text-sw-danger"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              {/* Step 1: Role Selection */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-sm font-semibold text-sw-charcoal">
                    {t('auth.selectRoleStep')}
                  </label>
                  <Badge variant="mint">{t('auth.roleBasedAccess')}</Badge>
                </div>

                <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                  {ROLE_OPTIONS.map((option) => {
                    const selected = form.role === option.value;
                    return (
                      <button
                        key={option.value}
                        type="button"
                        onClick={() => updateField('role', option.value)}
                        aria-pressed={selected}
                        className={[
                          'flex flex-col items-start justify-between rounded-2xl border p-4 text-left transition-all',
                          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sw-forest',
                          selected
                            ? 'border-sw-forest bg-sw-mint/70 ring-1 ring-sw-forest shadow-sm'
                            : 'border-sw-border bg-white hover:bg-sw-bg/70',
                        ].join(' ')}
                      >
                        <div className="flex w-full items-center justify-between gap-2">
                          <span className="text-sm font-bold text-sw-charcoal">
                            {t(`roles.${option.value}.label`)}
                          </span>
                          {selected && (
                            <CheckCircle2 className="h-4.5 w-4.5 shrink-0 text-sw-forest" />
                          )}
                        </div>
                        <p className="mt-2 text-xs leading-relaxed text-sw-muted">
                          {t(`roles.${option.value}.description`)}
                        </p>
                      </button>
                    );
                  })}
                </div>
                {fieldErrors.role && (
                  <p className="text-xs text-sw-danger">{fieldErrors.role}</p>
                )}
              </div>

              {/* Step 2: Account & Organization Details */}
              <div className="space-y-4 border-t border-sw-border pt-5">
                <p className="text-sm font-semibold text-sw-charcoal">
                  {t('auth.accountDetailsStep')}
                </p>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <Input
                    label={t('auth.fullNameLabel')}
                    placeholder={t('auth.fullNamePlaceholder')}
                    value={form.fullName}
                    onChange={(e) => updateField('fullName', e.target.value)}
                    error={fieldErrors.fullName}
                    leftIcon={<User className="h-4 w-4" />}
                    required
                  />

                  <Input
                    label={t('auth.orgNameLabel')}
                    placeholder={t('auth.orgNamePlaceholder')}
                    value={form.organizationName}
                    onChange={(e) =>
                      updateField('organizationName', e.target.value)
                    }
                    error={fieldErrors.organizationName}
                    leftIcon={<Building2 className="h-4 w-4" />}
                    required
                  />

                  <Input
                    label={t('auth.emailLabel')}
                    type="email"
                    autoComplete="email"
                    placeholder={t('auth.emailPlaceholder')}
                    value={form.email}
                    onChange={(e) => updateField('email', e.target.value)}
                    error={fieldErrors.email}
                    leftIcon={<Mail className="h-4 w-4" />}
                    required
                  />

                  <PasswordInput
                    label={t('auth.passwordLabel')}
                    autoComplete="new-password"
                    placeholder={t('auth.newPasswordPlaceholder')}
                    value={form.password}
                    onChange={(e) => updateField('password', e.target.value)}
                    error={fieldErrors.password}
                    helperText={t('auth.passwordHint')}
                    leftIcon={<Lock className="h-4 w-4" />}
                    required
                  />

                  <Input
                    label={t('auth.phoneOptionalLabel')}
                    type="tel"
                    placeholder={t('auth.phonePlaceholder')}
                    value={form.phone}
                    onChange={(e) => updateField('phone', e.target.value)}
                    error={fieldErrors['contactInfo.phone']}
                    leftIcon={<Phone className="h-4 w-4" />}
                  />

                  <Input
                    label={t('auth.cityOptionalLabel')}
                    placeholder={t('auth.cityPlaceholder')}
                    value={form.city}
                    onChange={(e) => updateField('city', e.target.value)}
                    error={fieldErrors['address.city']}
                    leftIcon={<MapPin className="h-4 w-4" />}
                  />
                </div>
              </div>

              <div className="flex flex-col gap-3 pt-2 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-sm text-sw-muted">
                  {t('auth.alreadyHaveAccount')}{' '}
                  <Link
                    to="/login"
                    className="font-semibold text-sw-forest hover:underline"
                  >
                    {t('auth.signInLink')}
                  </Link>
                </p>

                <Button
                  type="submit"
                  variant="primary"
                  size="lg"
                  loading={submitting}
                  leftIcon={<UserPlus className="h-4 w-4" />}
                >
                  {t('auth.createAccountButton')}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

export default RegisterPage;
