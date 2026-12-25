import { Loader2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import StockWiseLogo from '../brand/StockWiseLogo';

const SIZE_MAP = {
  sm: 'h-4 w-4',
  md: 'h-6 w-6',
  lg: 'h-9 w-9',
};

/**
 * Reusable loading spinner.
 */
function Loading({
  label,
  size = 'md',
  fullScreen = false,
  className = '',
}) {
  const { t } = useTranslation();
  const displayLabel = label === undefined ? t('common.loading') : label;

  const content = (
    <div
      role="status"
      aria-live="polite"
      className={[
        'flex flex-col items-center justify-center gap-2.5 text-sw-forest',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      {fullScreen && <StockWiseLogo showText={false} size="md" />}
      <Loader2
        className={['animate-spin text-sw-forest', SIZE_MAP[size] || SIZE_MAP.md].join(' ')}
      />
      {displayLabel && (
        <span className="text-sm font-medium text-sw-muted">{displayLabel}</span>
      )}
    </div>
  );

  if (fullScreen) {
    return (
      <div className="flex min-h-[60vh] w-full items-center justify-center p-6">
        {content}
      </div>
    );
  }

  return content;
}

export default Loading;
