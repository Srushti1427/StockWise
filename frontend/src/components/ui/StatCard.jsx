import Card from './Card';

const TONE_STYLES = {
  forest: 'bg-sw-mint text-sw-forest',
  sage: 'bg-sw-sage/15 text-sw-deep',
  orange: 'bg-sw-orange/15 text-[#B56E14]',
  danger: 'bg-sw-danger/12 text-sw-danger',
};

/**
 * KPI metric card for dashboard summaries.
 */
function StatCard({
  title,
  value,
  subtitle,
  icon: Icon,
  tone = 'forest',
  badge,
}) {
  return (
    <Card hoverable className="p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-sm font-medium text-sw-muted">
            {title}
          </p>
          <p className="mt-2 text-2xl sm:text-3xl font-bold tracking-tight text-sw-charcoal">
            {value}
          </p>
        </div>

        {Icon && (
          <div
            className={[
              'flex h-10 w-10 shrink-0 items-center justify-center rounded-xl',
              TONE_STYLES[tone] || TONE_STYLES.forest,
            ].join(' ')}
          >
            <Icon className="h-5 w-5" />
          </div>
        )}
      </div>

      {(subtitle || badge) && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-sw-border/60">
          {subtitle && <span className="text-xs text-sw-muted">{subtitle}</span>}
          {badge}
        </div>
      )}
    </Card>
  );
}

export default StatCard;
