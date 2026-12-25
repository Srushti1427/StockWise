import { useEffect } from 'react';
import { X } from 'lucide-react';

/**
 * Accessible modal dialog with Escape key & backdrop dismissal.
 */
function Modal({
  isOpen,
  onClose,
  title,
  description,
  children,
  footer,
  maxWidth = 'max-w-lg',
}) {
  useEffect(() => {
    if (!isOpen) return undefined;

    function handleKeyDown(event) {
      if (event.key === 'Escape') {
        onClose?.();
      }
    }

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-title"
    >
      <div
        className="fixed inset-0 bg-sw-charcoal/45 backdrop-blur-[1px]"
        onClick={onClose}
      />

      <div
        className={[
          'relative z-10 w-full rounded-2xl border border-sw-border bg-white shadow-xl',
          maxWidth,
        ].join(' ')}
      >
        <div className="flex items-start justify-between gap-3 border-b border-sw-border px-5 py-4">
          <div className="min-w-0">
            <h3 id="modal-title" className="text-base font-semibold text-sw-charcoal">
              {title}
            </h3>
            {description && (
              <p className="mt-0.5 text-xs sm:text-sm text-sw-muted">{description}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-sw-muted hover:bg-sw-bg hover:text-sw-charcoal focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sw-forest"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-[70vh] overflow-y-auto p-5">{children}</div>

        {footer && (
          <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-sw-border bg-sw-bg/50 px-5 py-3.5 rounded-b-2xl">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}

export default Modal;
