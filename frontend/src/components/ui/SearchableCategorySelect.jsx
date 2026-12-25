import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Check, ChevronDown, Plus, Search } from 'lucide-react';
import { createCategory, fetchCategories } from '../../services/inventoryService';

export const DEFAULT_CATEGORY_NAMES = [
  'Groceries',
  'Dairy Products',
  'Fruits',
  'Vegetables',
  'Beverages',
  'Snacks',
  'Personal Care',
  'Household Items',
  'Medicines',
  'Stationery',
  'Bakery Products',
  'Other',
];

/**
 * Mobile-friendly searchable category dropdown with multilingual labels (en, hi, mr)
 * and optional inline creation of new categories for authorized managers.
 */
function SearchableCategorySelect({
  label,
  value,
  onChange,
  includeAllOption = false,
  allowCreate = false,
  helperText = '',
  className = '',
}) {
  const { t } = useTranslation();
  const buttonId = useId();
  const containerRef = useRef(null);

  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [categories, setCategories] = useState(
    DEFAULT_CATEGORY_NAMES.map((name) => ({ name }))
  );
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState('');

  useEffect(() => {
    let mounted = true;
    async function load() {
      try {
        const res = await fetchCategories();
        if (mounted && Array.isArray(res.data?.items) && res.data.items.length > 0) {
          setCategories(res.data.items);
        }
      } catch {
        // Fallback to DEFAULT_CATEGORY_NAMES already in state
      }
    }
    load();
    return () => {
      mounted = false;
    };
  }, []);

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

  const translateCategory = (catName) => {
    if (!catName) return '';
    if (catName === 'all') return t('inventory.allCategories');
    return t(`categories.${catName}`, { defaultValue: catName });
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return categories.filter((cat) => {
      if (!q) return true;
      const canonical = cat.name.toLowerCase();
      const localized = translateCategory(cat.name).toLowerCase();
      return canonical.includes(q) || localized.includes(q);
    });
  }, [categories, search, t]);

  const handleCreateNew = async () => {
    const trimmed = search.trim();
    if (!trimmed) return;
    setCreateError('');
    setCreating(true);
    try {
      const res = await createCategory({ name: trimmed });
      const created = res.data.category;
      setCategories((prev) => [...prev, created]);
      onChange(created.name);
      setSearch('');
      setOpen(false);
    } catch (err) {
      setCreateError(err.message || t('productForm.addCategoryError'));
    } finally {
      setCreating(false);
    }
  };

  const displayValue = value
    ? translateCategory(value)
    : t('productForm.selectCategoryPlaceholder');

  return (
    <div ref={containerRef} className={['relative w-full space-y-1.5', className].join(' ')}>
      {label && (
        <label htmlFor={buttonId} className="block text-sm font-medium text-sw-charcoal">
          {label}
        </label>
      )}

      <button
        id={buttonId}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
        className="flex min-h-[46px] w-full items-center justify-between gap-2 rounded-xl border border-sw-border bg-white px-3.5 py-2 text-left text-sm text-sw-charcoal transition-colors hover:bg-sw-bg/50 focus:border-sw-forest focus:outline-none focus:ring-2 focus:ring-sw-forest/15"
      >
        <span className={['truncate', !value ? 'text-sw-muted/80' : ''].join(' ')}>
          {displayValue}
        </span>
        <ChevronDown className="h-4 w-4 shrink-0 text-sw-muted" />
      </button>

      {helperText && <p className="text-xs text-sw-muted">{helperText}</p>}

      {open && (
        <div
          role="listbox"
          className="absolute left-0 right-0 z-40 mt-1 rounded-2xl border border-sw-border bg-white p-2 shadow-xl"
        >
          <div className="relative mb-2">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-sw-muted" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setCreateError('');
              }}
              placeholder={t('productForm.searchCategoryPlaceholder')}
              className="h-9 w-full rounded-lg border border-sw-border bg-sw-bg/60 pl-8 pr-3 text-xs sm:text-sm text-sw-charcoal focus:border-sw-forest focus:bg-white focus:outline-none"
            />
          </div>

          <div className="max-h-56 overflow-y-auto space-y-0.5">
            {includeAllOption && (
              <button
                type="button"
                onClick={() => {
                  onChange('all');
                  setOpen(false);
                }}
                className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm hover:bg-sw-mint/60"
              >
                <span>{t('inventory.allCategories')}</span>
                {value === 'all' && <Check className="h-4 w-4 text-sw-forest" />}
              </button>
            )}

            {filtered.map((cat) => {
              const selected = value === cat.name;
              return (
                <button
                  key={cat.name}
                  type="button"
                  onClick={() => {
                    onChange(cat.name);
                    setOpen(false);
                  }}
                  className={[
                    'flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm transition-colors',
                    selected ? 'bg-sw-mint text-sw-forest font-semibold' : 'hover:bg-sw-mint/50',
                  ].join(' ')}
                >
                  <span className="truncate">{translateCategory(cat.name)}</span>
                  {selected && <Check className="h-4 w-4 shrink-0 text-sw-forest" />}
                </button>
              );
            })}

            {filtered.length === 0 && (
              <p className="px-3 py-2 text-xs text-sw-muted">
                {t('productForm.noCategoryMatch')}
              </p>
            )}
          </div>

          {allowCreate &&
            search.trim().length >= 2 &&
            !categories.some(
              (c) => c.name.toLowerCase() === search.trim().toLowerCase()
            ) && (
              <div className="mt-2 border-t border-sw-border pt-2">
                {createError && (
                  <p className="mb-1 text-xs text-sw-danger">{createError}</p>
                )}
                <button
                  type="button"
                  disabled={creating}
                  onClick={handleCreateNew}
                  className="flex w-full items-center gap-1.5 rounded-lg bg-sw-mint/70 px-3 py-2 text-xs sm:text-sm font-semibold text-sw-forest hover:bg-sw-mint"
                >
                  <Plus className="h-4 w-4 shrink-0" />
                  <span className="truncate">
                    {t('productForm.addNewCategoryBtn', { name: search.trim() })}
                  </span>
                </button>
              </div>
            )}
        </div>
      )}
    </div>
  );
}

export default SearchableCategorySelect;

