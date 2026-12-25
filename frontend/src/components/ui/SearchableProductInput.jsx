import { useEffect, useId, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { CheckCircle2, Search } from 'lucide-react';
import { fetchProductSuggestions } from '../../services/inventoryService';

/**
 * Debounced autocomplete input for Product Name.
 * Shows existing matching items (Name, Category, Brand, Code) so retailers
 * can open an existing item instead of creating duplicates, or enter a new name.
 */
function SearchableProductInput({
  label,
  value,
  onChange,
  onSelectExisting,
  disabled = false,
  required = false,
  placeholder = '',
  helperText = '',
}) {
  const { t } = useTranslation();
  const inputId = useId();
  const containerRef = useRef(null);

  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [suggestions, setSuggestions] = useState([]);

  useEffect(() => {
    function handleOutside(event) {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setOpen(false);
      }
    }
    function handleEscape(event) {
      if (event.key === 'Escape') setOpen(false);
    }
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleEscape);
    };
  }, []);

  useEffect(() => {
    if (disabled || !open) return undefined;

    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await fetchProductSuggestions(value.trim());
        setSuggestions(res.data?.items || []);
      } catch {
        setSuggestions([]);
      } finally {
        setLoading(false);
      }
    }, 250);

    return () => clearTimeout(timer);
  }, [value, open, disabled]);

  const translateCategory = (catName) =>
    t(`categories.${catName}`, { defaultValue: catName });

  return (
    <div ref={containerRef} className="relative w-full space-y-1.5">
      {label && (
        <label htmlFor={inputId} className="block text-sm font-medium text-sw-charcoal">
          {label}
        </label>
      )}

      <div className="relative">
        <span className="pointer-events-none absolute inset-y-0 left-3.5 flex items-center text-sw-muted">
          <Search className="h-4 w-4" />
        </span>
        <input
          id={inputId}
          type="text"
          value={value}
          disabled={disabled}
          required={required}
          placeholder={placeholder}
          autoComplete="off"
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            onChange(e.target.value);
            setOpen(true);
          }}
          className={[
            'w-full min-h-[46px] rounded-xl border border-sw-border bg-white pl-10 pr-3.5 py-2 text-sm text-sw-charcoal',
            'placeholder:text-sw-muted/75 transition-colors',
            'focus:border-sw-forest focus:outline-none focus:ring-2 focus:ring-sw-forest/15',
            'disabled:cursor-not-allowed disabled:bg-sw-bg disabled:text-sw-muted',
          ].join(' ')}
        />
      </div>

      {helperText && <p className="text-xs text-sw-muted">{helperText}</p>}

      {open && !disabled && (
        <div
          role="listbox"
          className="absolute left-0 right-0 z-40 mt-1 max-h-64 overflow-y-auto rounded-2xl border border-sw-border bg-white p-1.5 shadow-xl"
        >
          {loading ? (
            <p className="px-3 py-2.5 text-xs text-sw-muted">{t('common.loading')}</p>
          ) : suggestions.length === 0 ? (
            <div className="px-3 py-2.5 text-xs text-sw-muted">
              {value.trim()
                ? t('productForm.noMatchingProductNew', { name: value.trim() })
                : t('productForm.typeToSearchProduct')}
            </div>
          ) : (
            <>
              <p className="px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-sw-muted">
                {t('productForm.existingSuggestionsHeader')}
              </p>
              {suggestions.map((item) => (
                <button
                  key={item._id}
                  type="button"
                  role="option"
                  onClick={() => {
                    setOpen(false);
                    onSelectExisting?.(item);
                  }}
                  className="flex w-full items-start justify-between gap-2 rounded-xl px-3 py-2.5 text-left hover:bg-sw-mint/70 transition-colors"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-sw-charcoal">
                      {item.name}
                    </p>
                    <p className="truncate text-xs text-sw-muted">
                      {translateCategory(item.category)}
                      {item.brand ? ` · ${item.brand}` : ''}
                      {` · ${item.sku}`}
                    </p>
                  </div>
                  <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-sw-mint px-2 py-0.5 text-[11px] font-medium text-sw-forest">
                    <CheckCircle2 className="h-3 w-3" />
                    {t('productForm.openExistingBadge')}
                  </span>
                </button>
              ))}
            </>
          )}
        </div>
      )}
    </div>
  );
}

export default SearchableProductInput;

