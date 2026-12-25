import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Globe,
  Settings as SettingsIcon,
  User,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Toast,
} from '../components/ui';
import LanguageSelector from '../components/ui/LanguageSelector';
import { SUPPORTED_LANGUAGES } from '../i18n';

/**
 * Workspace Settings page with persistent per-user language preference.
 */
function SettingsPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();

  const [toast, setToast] = useState({
    visible: false,
    variant: 'success',
    title: '',
    message: '',
  });

  const handleLanguageChanged = (langCode, result) => {
    const langObj = SUPPORTED_LANGUAGES.find((l) => l.code === langCode);
    setToast({
      visible: true,
      variant: result?.synced ? 'success' : 'warning',
      title: t('settings.languageSavedTitle'),
      message: result?.synced
        ? t('settings.languageSavedMessage', { language: langObj?.nativeName || langCode })
        : t('settings.languageSaveError'),
    });
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      {toast.visible && (
        <Toast
          visible={toast.visible}
          variant={toast.variant}
          title={toast.title}
          message={toast.message}
          onClose={() => setToast((p) => ({ ...p, visible: false }))}
        />
      )}

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Globe className="h-5 w-5 text-sw-forest" />
            {t('settings.languageCardTitle')}
          </CardTitle>
          <CardDescription>{t('settings.languageCardDesc')}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="max-w-xs space-y-1.5">
            <label className="block text-sm font-medium text-sw-charcoal">
              {t('common.language')}
            </label>
            <LanguageSelector onChanged={handleLanguageChanged} />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <SettingsIcon className="h-5 w-5 text-sw-forest" />
            {t('settings.accountShortcutTitle')}
          </CardTitle>
          <CardDescription>{t('settings.accountShortcutDesc')}</CardDescription>
        </CardHeader>
        <CardContent>
          <Button
            variant="outline"
            leftIcon={<User className="h-4 w-4" />}
            onClick={() => navigate('/profile')}
          >
            {t('settings.manageProfileBtn')}
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}

export default SettingsPage;
