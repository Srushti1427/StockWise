import { useId } from 'react';

/**
 * Accessible, mobile-friendly form input component.
 */
function Input({
  label,
  error,
  helperText,
  leftIcon = null,
  rightElement = null,
  id,
  className = '',
  containerClassName = '',
  ...props
}) {
  const generatedId = useId();
  const inputId = id || generatedId;

  return (
    <div className={['w-full space-y-1.5', containerClassName].filter(Boolean).join(' ')}>
      {label && (
        <label
          htmlFor={inputId}
          className="block text-sm font-medium text-sw-charcoal"
        >
          {label}
        </label>
      )}

      <div className="relative">
        {leftIcon && (
          <span className="pointer-events-none absolute inset-y-0 left-3.5 flex items-center text-sw-muted">
            {leftIcon}
          </span>
        )}

        <input
          id={inputId}
          aria-invalid={Boolean(error)}
          className={[
            'w-full min-h-[44px] rounded-xl border bg-white px-3.5 py-2 text-sm text-sw-charcoal',
            'placeholder:text-sw-muted/75 transition-colors',
            'focus:outline-none focus:ring-2 focus:ring-offset-0',
            leftIcon ? 'pl-10' : '',
            rightElement ? 'pr-11' : '',
            error
              ? 'border-sw-danger focus:border-sw-danger focus:ring-sw-danger/20'
              : 'border-sw-border focus:border-sw-forest focus:ring-sw-forest/15',
            'disabled:cursor-not-allowed disabled:bg-sw-bg disabled:text-sw-muted',
            className,
          ]
            .filter(Boolean)
            .join(' ')}
          {...props}
        />

        {rightElement && (
          <span className="absolute inset-y-0 right-2 flex items-center">
            {rightElement}
          </span>
        )}
      </div>

      {error ? (
        <p className="text-xs text-sw-danger">{error}</p>
      ) : helperText ? (
        <p className="text-xs text-sw-muted">{helperText}</p>
      ) : null}
    </div>
  );
}

export default Input;
