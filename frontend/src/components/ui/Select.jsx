import { useId } from 'react';
import { ChevronDown } from 'lucide-react';

/**
 * Accessible, styled select dropdown matching StockWise Input styling.
 */
function Select({
  label,
  options = [],
  children,
  error,
  id,
  className = '',
  containerClassName = '',
  ...props
}) {
  const generatedId = useId();
  const selectId = id || generatedId;

  return (
    <div className={['w-full space-y-1.5', containerClassName].filter(Boolean).join(' ')}>
      {label && (
        <label htmlFor={selectId} className="block text-sm font-medium text-sw-charcoal">
          {label}
        </label>
      )}
      <div className="relative">
        <select
          id={selectId}
          className={[
            'w-full min-h-[44px] appearance-none rounded-xl border bg-white pl-3.5 pr-9 py-2 text-sm text-sw-charcoal',
            'transition-colors focus:outline-none focus:ring-2 focus:ring-offset-0',
            error
              ? 'border-sw-danger focus:border-sw-danger focus:ring-sw-danger/20'
              : 'border-sw-border focus:border-sw-forest focus:ring-sw-forest/15',
            className,
          ]
            .filter(Boolean)
            .join(' ')}
          {...props}
        >
          {Array.isArray(options) && options.length > 0
            ? options.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))
            : children}
        </select>
        <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-sw-muted" />
      </div>
      {error && <p className="text-xs text-sw-danger">{error}</p>}
    </div>
  );
}

export default Select;
