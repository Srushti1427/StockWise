/**
 * Subtle loading skeleton primitives for cards, rows, and charts.
 */
export function Skeleton({ className = '' }) {
  return (
    <div
      aria-hidden="true"
      className={['animate-pulse rounded-lg bg-sw-border/70', className]
        .filter(Boolean)
        .join(' ')}
    />
  );
}

export function StatCardSkeleton() {
  return (
    <div className="rounded-2xl border border-sw-border bg-white p-5 shadow-card space-y-3">
      <div className="flex items-center justify-between">
        <Skeleton className="h-4 w-24" />
        <Skeleton className="h-9 w-9 rounded-xl" />
      </div>
      <Skeleton className="h-7 w-32" />
      <Skeleton className="h-3.5 w-28" />
    </div>
  );
}

export function TableSkeleton({ rows = 4 }) {
  return (
    <div className="space-y-3">
      {Array.from({ length: rows }).map((_, idx) => (
        <div key={idx} className="flex items-center gap-3">
          <Skeleton className="h-10 flex-1" />
        </div>
      ))}
    </div>
  );
}
