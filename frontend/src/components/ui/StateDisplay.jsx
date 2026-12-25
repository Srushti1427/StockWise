import { AlertCircle, Inbox, RefreshCw } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import Button from './Button';

/**
 * Clean empty state for tables, lists, and unpopulated modules.
 */
export function EmptyState({
  icon: Icon = Inbox,
  title,
  description,
  actionLabel,
  onAction,
  className = '',
}) {
  const { t } = useTranslation();

  return (
    <div
      className={[
        'flex flex-col items-center justify-center rounded-2xl border border-dashed border-sw-border bg-sw-bg/50 px-6 py-10 text-center',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-sw-mint text-sw-forest">
        <Icon className="h-6 w-6" />
      </div>
      <h3 className="mt-4 text-base font-semibold text-sw-charcoal">
        {title || t('common.noItemsFound')}
      </h3>
      <p className="mt-1 max-w-sm text-sm text-sw-muted">
        {description || t('common.noDataYet')}
      </p>
      {actionLabel && onAction && (
        <div className="mt-5">
          <Button variant="primary" size="sm" onClick={onAction}>
            {actionLabel}
          </Button>
        </div>
      )}
    </div>
  );
}

/**
 * Clean error state with optional retry action.
 */
export function ErrorState({
  title,
  description,
  onRetry,
  className = '',
}) {
  const { t } = useTranslation();

  return (
    <div
      role="alert"
      className={[
        'flex flex-col items-center justify-center rounded-2xl border border-sw-danger/25 bg-sw-danger/5 px-6 py-8 text-center',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-sw-danger/15 text-sw-danger">
        <AlertCircle className="h-5 w-5" />
      </div>
      <h3 className="mt-3 text-base font-semibold text-sw-charcoal">
        {title || t('common.unableToLoad')}
      </h3>
      <p className="mt-1 max-w-sm text-sm text-sw-muted">
        {description || t('common.somethingWentWrong')}
      </p>
      {onRetry && (
        <div className="mt-4">
          <Button
            variant="outline"
            size="sm"
            onClick={onRetry}
            leftIcon={<RefreshCw className="h-4 w-4" />}
          >
            {t('common.tryAgain')}
          </Button>
        </div>
      )}
    </div>
  );
}
