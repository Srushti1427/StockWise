import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Building2, CheckCircle2, Mail, MapPin, Phone, Shield, User } from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
  Toast,
} from '../components/ui';
import { useAuth } from '../hooks/useAuth';

/**
 * Authenticated user profile and permissions page.
 */
function ProfilePage() {
  const { t } = useTranslation();
  const { user, updateProfile } = useAuth();

  const roleLabel = user?.role
    ? t(`roles.${user.role}.label`, { defaultValue: user.role })
    : '';
  const rolePermissions = user?.role
    ? t(`roles.${user.role}.permissions`, { returnObjects: true, defaultValue: [] })
    : [];

  const [form, setForm] = useState({
    fullName: user?.fullName || '',
    organizationName: user?.organizationName || '',
    phone: user?.contactInfo?.phone || '',
    city: user?.address?.city || '',
    state: user?.address?.state || '',
  });
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState({
    visible: false,
    variant: 'success',
    title: '',
    message: '',
  });

  const handleSubmit = async (event) => {
    event.preventDefault();
    setSaving(true);
    try {
      await updateProfile({
        fullName: form.fullName.trim(),
        organizationName: form.organizationName.trim(),
        contactInfo: { phone: form.phone.trim() },
        address: { city: form.city.trim(), state: form.state.trim() },
      });
      setToast({
        visible: true,
        variant: 'success',
        title: t('profile.updatedTitle'),
        message: t('profile.updatedMessage'),
      });
    } catch (err) {
      setToast({
        visible: true,
        variant: 'danger',
        title: t('profile.updateFailedTitle'),
        message: err.message || t('profile.updateFailedMessage'),
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {toast.visible && (
        <Toast
          visible={toast.visible}
          variant={toast.variant}
          title={toast.title}
          message={toast.message}
          onClose={() => setToast((prev) => ({ ...prev, visible: false }))}
        />
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Account Summary & Permissions */}
        <Card className="lg:col-span-5">
          <CardHeader>
            <div className="flex items-center justify-between gap-2">
              <CardTitle>{t('profile.accountOverview')}</CardTitle>
              <Badge variant="low">{user?.status || 'ACTIVE'}</Badge>
            </div>
            <CardDescription>{t('profile.overviewDesc')}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center gap-3 rounded-xl bg-sw-mint/60 p-3.5">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-sw-forest text-sm font-bold text-white">
                {user?.fullName
                  ?.split(' ')
                  .map((p) => p[0])
                  .join('')
                  .slice(0, 2)
                  .toUpperCase() || 'SW'}
              </div>
              <div className="min-w-0">
                <p className="truncate text-sm font-bold text-sw-charcoal">
                  {user?.fullName}
                </p>
                <p className="truncate text-xs text-sw-muted">{user?.email}</p>
              </div>
            </div>

            <div className="space-y-2 text-sm">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sw-muted">{t('profile.role')}</span>
                <Badge variant="forest">{roleLabel}</Badge>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-sw-muted">{t('profile.organization')}</span>
                <span className="font-medium text-sw-charcoal">
                  {user?.organizationName}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-sw-muted">{t('profile.memberSince')}</span>
                <span className="font-medium text-sw-charcoal">
                  {user?.createdAt
                    ? new Date(user.createdAt).toLocaleDateString()
                    : '—'}
                </span>
              </div>
            </div>

            <div className="border-t border-sw-border pt-4">
              <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-sw-muted">
                <Shield className="h-3.5 w-3.5 text-sw-forest" />
                {t('profile.rolePermissions')}
              </p>
              <ul className="mt-2.5 space-y-2">
                {(Array.isArray(rolePermissions) ? rolePermissions : []).map((perm) => (
                  <li
                    key={perm}
                    className="flex items-center gap-2 text-xs sm:text-sm text-sw-charcoal"
                  >
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-sw-success" />
                    <span>{perm}</span>
                  </li>
                ))}
              </ul>
            </div>
          </CardContent>
        </Card>

        {/* Editable Profile Form */}
        <Card className="lg:col-span-7">
          <CardHeader>
            <CardTitle>{t('profile.editProfileTitle')}</CardTitle>
            <CardDescription>{t('profile.editProfileDesc')}</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Input
                  label={t('auth.fullNameLabel')}
                  value={form.fullName}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, fullName: e.target.value }))
                  }
                  leftIcon={<User className="h-4 w-4" />}
                  required
                />
                <Input
                  label={t('auth.orgNameLabel')}
                  value={form.organizationName}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      organizationName: e.target.value,
                    }))
                  }
                  leftIcon={<Building2 className="h-4 w-4" />}
                  required
                />
                <Input
                  label={t('auth.emailLabel')}
                  value={user?.email || ''}
                  disabled
                  leftIcon={<Mail className="h-4 w-4" />}
                  helperText={t('profile.emailLockedHint')}
                />
                <Input
                  label={t('profile.phoneLabel')}
                  value={form.phone}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, phone: e.target.value }))
                  }
                  leftIcon={<Phone className="h-4 w-4" />}
                />
                <Input
                  label={t('profile.cityLabel')}
                  value={form.city}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, city: e.target.value }))
                  }
                  leftIcon={<MapPin className="h-4 w-4" />}
                />
                <Input
                  label={t('profile.stateLabel')}
                  value={form.state}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, state: e.target.value }))
                  }
                />
              </div>

              <div className="flex justify-end pt-2">
                <Button type="submit" variant="primary" loading={saving}>
                  {t('common.saveChanges')}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

export default ProfilePage;
