/**
 * Rounded white dashboard card with minimal border and soft shadow.
 */
function Card({ children, hoverable = false, className = '' }) {
  return (
    <div
      className={[
        'rounded-2xl border border-sw-border bg-white shadow-card',
        hoverable ? 'transition-shadow duration-150 hover:shadow-card-hover' : '',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      {children}
    </div>
  );
}

export function CardHeader({ children, className = '' }) {
  return (
    <div
      className={['border-b border-sw-border/70 px-5 py-4', className]
        .filter(Boolean)
        .join(' ')}
    >
      {children}
    </div>
  );
}

export function CardTitle({ children, className = '' }) {
  return (
    <h2
      className={['text-base font-semibold text-sw-charcoal', className]
        .filter(Boolean)
        .join(' ')}
    >
      {children}
    </h2>
  );
}

export function CardDescription({ children, className = '' }) {
  return (
    <p
      className={['mt-0.5 text-xs sm:text-sm text-sw-muted', className]
        .filter(Boolean)
        .join(' ')}
    >
      {children}
    </p>
  );
}

export function CardContent({ children, className = '' }) {
  return (
    <div className={['p-5', className].filter(Boolean).join(' ')}>
      {children}
    </div>
  );
}

export function CardFooter({ children, className = '' }) {
  return (
    <div
      className={[
        'border-t border-sw-border/70 bg-sw-bg/50 px-5 py-3.5 rounded-b-2xl',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      {children}
    </div>
  );
}

export default Card;
