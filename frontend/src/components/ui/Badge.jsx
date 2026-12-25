const BADGE_VARIANTS = {
  forest: 'bg-sw-forest text-white border-sw-forest',
  mint: 'bg-sw-mint text-sw-forest border-sw-border',
  sage: 'bg-sw-sage/15 text-sw-deep border-sw-sage/30',
  low: 'bg-[#568B49]/12 text-[#568B49] border-[#568B49]/25',
  success: 'bg-[#568B49]/12 text-[#568B49] border-[#568B49]/25',
  medium: 'bg-sw-orange/15 text-[#B56E14] border-sw-orange/35',
  warning: 'bg-sw-orange/15 text-[#B56E14] border-sw-orange/35',
  high: 'bg-sw-danger/12 text-sw-danger border-sw-danger/25',
  danger: 'bg-sw-danger/12 text-sw-danger border-sw-danger/25',
  info: 'bg-sky-50 text-sky-700 border-sky-200',
  neutral: 'bg-sw-bg text-sw-muted border-sw-border',
};

/**
 * Compact status and risk pill badge.
 */
function Badge({ children, variant = 'mint', className = '' }) {
  return (
    <span
      className={[
        'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap',
        BADGE_VARIANTS[variant] || BADGE_VARIANTS.mint,
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      {children}
    </span>
  );
}

export default Badge;
