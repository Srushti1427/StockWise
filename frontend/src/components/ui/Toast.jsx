import { CheckCircle2, AlertTriangle, Info, XCircle, X } from 'lucide-react';

const TOAST_STYLES = {
  success: {
    wrapper: 'border-[#568B49]/30 bg-white text-sw-charcoal',
    iconWrap: 'bg-sw-mint text-[#568B49]',
    Icon: CheckCircle2,
  },
  warning: {
    wrapper: 'border-sw-orange/40 bg-white text-sw-charcoal',
    iconWrap: 'bg-sw-orange/15 text-[#B56E14]',
    Icon: AlertTriangle,
  },
  danger: {
    wrapper: 'border-sw-danger/35 bg-white text-sw-charcoal',
    iconWrap: 'bg-sw-danger/12 text-sw-danger',
    Icon: XCircle,
  },
  error: {
    wrapper: 'border-sw-danger/35 bg-white text-sw-charcoal',
    iconWrap: 'bg-sw-danger/12 text-sw-danger',
    Icon: XCircle,
  },
  info: {
    wrapper: 'border-sw-border bg-white text-sw-charcoal',
    iconWrap: 'bg-sw-mint text-sw-forest',
    Icon: Info,
  },
};

/**
 * Dismissible notification banner/toast.
 */
function Toast({
  visible,
  variant = 'success',
  title,
  message,
  onClose,
  className = '',
}) {
  if (!visible) return null;

  const style = TOAST_STYLES[variant] || TOAST_STYLES.success;
  const { Icon } = style;

  return (
    <div
      role="status"
      aria-live="polite"
      className={[
        'flex items-start gap-3 rounded-2xl border p-3.5 shadow-card-hover',
        style.wrapper,
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <div
        className={[
          'flex h-8 w-8 shrink-0 items-center justify-center rounded-xl',
          style.iconWrap,
        ].join(' ')}
      >
        <Icon className="h-4 w-4" />
      </div>
      <div className="min-w-0 flex-1">
        {title && <p className="text-sm font-semibold text-sw-charcoal">{title}</p>}
        {message && <p className="text-xs sm:text-sm text-sw-muted">{message}</p>}
      </div>
      {onClose && (
        <button
          type="button"
          onClick={onClose}
          aria-label="Dismiss notification"
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-sw-muted hover:bg-sw-bg hover:text-sw-charcoal"
        >
          <X className="h-4 w-4" />
        </button>
      )}
    </div>
  );
}

export default Toast;
