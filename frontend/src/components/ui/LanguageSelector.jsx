import { Globe } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { SUPPORTED_LANGUAGES } from '../../i18n';
import { useAuth } from '../../hooks/useAuth';

/**
 * Accessible language switcher displaying native language names (English, हिन्दी, मराठी).
 * Persists selection per user in localStorage and MongoDB profile.
 */
function LanguageSelector({ compact = false, onChanged, className = '' }) {
  const { i18n, t } = useTranslation();
  const { changeLanguage } = useAuth();

  const currentLang = SUPPORTED_LANGUAGES.some((l) => l.code === i18n.language)
    ? i18n.language
    : 'en';

  const handleChange = async (event) => {
    const nextLang = event.target.value;
    const result = await changeLanguage(nextLang);
    onChanged?.(nextLang, result);
  };

  return (
    <div
      className={['inline-flex items-center gap-1.5', className]
        .filter(Boolean)
        .join(' ')}
    >
      <Globe className="h-4 w-4 shrink-0 text-sw-forest" aria-hidden="true" />
      <select
        aria-label={t('common.selectLanguage')}
        value={currentLang}
        onChange={handleChange}
        className={[
          'rounded-xl border border-sw-border bg-white text-sm font-medium text-sw-charcoal',
          'transition-colors hover:bg-sw-mint/50 focus:border-sw-forest focus:outline-none focus:ring-2 focus:ring-sw-forest/15',
          compact ? 'h-10 px-2.5' : 'min-h-[44px] px-3.5 py-2 w-full',
        ].join(' ')}
      >
        {SUPPORTED_LANGUAGES.map((lang) => (
          <option key={lang.code} value={lang.code}>
            {lang.nativeName}
          </option>
        ))}
      </select>
    </div>
  );
}

export default LanguageSelector;

