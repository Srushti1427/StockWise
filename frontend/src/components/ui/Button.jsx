import { Loader2 } from 'lucide-react';

const VARIANT_STYLES = {
  primary:
    'bg-sw-forest text-white hover:bg-sw-deep focus-visible:ring-sw-forest shadow-sm',
  secondary:
    'bg-sw-mint text-sw-forest hover:bg-sw-border focus-visible:ring-sw-deep',
  accent:
    'bg-sw-orange text-sw-charcoal hover:opacity-90 focus-visible:ring-sw-orange shadow-sm font-semibold',
  outline:
    'border border-sw-border bg-white text-sw-charcoal hover:bg-sw-bg focus-visible:ring-sw-forest',
  ghost:
    'bg-transparent text-sw-charcoal hover:bg-sw-mint/70 focus-visible:ring-sw-forest',
  danger:
    'bg-sw-danger text-white hover:opacity-90 focus-visible:ring-sw-danger shadow-sm',
};

const SIZE_STYLES = {
  sm: 'min-h-[42px] px-3.5 py-2 text-sm',
  md: 'min-h-[46px] px-4 py-2.5 text-sm sm:text-base',
  lg: 'min-h-[52px] px-6 py-3 text-base',
};

/**
 * Touch-friendly reusable button component using official StockWise tokens.
 */
function Button({
  children,
  type = 'button',
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled = false,
  fullWidth = false,
  leftIcon = null,
  rightIcon = null,
  className = '',
  ...props
}) {
  const isDisabled = disabled || loading;

  return (
    <button
      type={type}
      disabled={isDisabled}
      className={[
        'inline-flex items-center justify-center gap-2 rounded-xl font-medium transition-colors duration-150',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2',
        'disabled:cursor-not-allowed disabled:opacity-55',
        VARIANT_STYLES[variant] || VARIANT_STYLES.primary,
        SIZE_STYLES[size] || SIZE_STYLES.md,
        fullWidth ? 'w-full' : '',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
      {...props}
    >
      {loading ? <Loader2 className="h-4 w-4 animate-spin shrink-0" /> : leftIcon}
      <span className="truncate">{children}</span>
      {!loading && rightIcon}
    </button>
  );
}

export default Button;
