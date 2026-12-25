import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AlertCircle, ArrowLeft, Save } from 'lucide-react';
import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
  Loading,
  SearchableCategorySelect,
  SearchableProductInput,
  Select,
} from '../components/ui';
import {
  createProduct,
  fetchNextProductCode,
  fetchProductById,
  updateProduct,
} from '../services/inventoryService';
import { getFriendlyErrorMessage } from '../utils/friendlyError';

/**
 * Add or Edit Product form page with searchable product name autocomplete,
 * auto-generated read-only product code, and searchable category dropdown.
 */
function ProductFormPage() {
  const { t } = useTranslation();
  const { id } = useParams();
  const isEditing = Boolean(id);
  const navigate = useNavigate();

  const [loading, setLoading] = useState(isEditing);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [form, setForm] = useState({
    name: '',
    sku: '',
    category: 'Groceries',
    brand: '',
    unit: 'units',
    description: '',
  });

  const unitOptions = [
    { value: 'units', label: t('productForm.units.units') },
    { value: 'kg', label: t('productForm.units.kg') },
    { value: 'g', label: t('productForm.units.g') },
    { value: 'liters', label: t('productForm.units.liters') },
    { value: 'ml', label: t('productForm.units.ml') },
    { value: 'packs', label: t('productForm.units.packs') },
    { value: 'boxes', label: t('productForm.units.boxes') },
  ];

  useEffect(() => {
    async function load() {
      if (isEditing) {
        try {
          const res = await fetchProductById(id);
          const p = res.data.product;
          setForm({
            name: p.name || '',
            sku: p.sku || '',
            category: p.category || 'Groceries',
            brand: p.brand || '',
            unit: p.unit || 'units',
            description: p.description || '',
          });
        } catch (err) {
          setError(getFriendlyErrorMessage(err, t, 'productForm.loadError'));
        } finally {
          setLoading(false);
        }
        return;
      }

      try {
        const res = await fetchNextProductCode();
        setForm((prev) => ({ ...prev, sku: res.data?.nextCode || 'SW-000001' }));
      } catch {
        setForm((prev) => ({ ...prev, sku: 'SW-000001' }));
      } finally {
        setLoading(false);
      }
    }

    load();
  }, [id, isEditing, t]);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');
    if (!form.category) {
      setError(t('productForm.selectCategoryPlaceholder'));
      return;
    }
    setSubmitting(true);

    try {
      const payload = {
        name: form.name,
        category: form.category,
        brand: form.brand,
        unit: form.unit,
        description: form.description,
      };
      if (isEditing) {
        await updateProduct(id, payload);
        navigate(`/inventory/${id}`, { replace: true });
      } else {
        const res = await createProduct(payload);
        navigate(`/inventory/${res.data.product._id}`, { replace: true });
      }
    } catch (err) {
      setError(getFriendlyErrorMessage(err, t, 'productForm.saveError'));
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return <Loading fullScreen label={t('productForm.loadingProduct')} />;
  }

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <Button
        variant="ghost"
        size="sm"
        onClick={() => navigate('/inventory')}
        leftIcon={<ArrowLeft className="h-4 w-4" />}
      >
        {t('productForm.backToInventory')}
      </Button>

      <Card>
        <CardHeader>
          <CardTitle>
            {isEditing ? t('productForm.editTitle') : t('productForm.addTitle')}
          </CardTitle>
          <CardDescription>
            {isEditing ? t('productForm.editDesc') : t('productForm.addDesc')}
          </CardDescription>
        </CardHeader>

        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            {error && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-xl border border-sw-danger/30 bg-sw-danger/10 p-3 text-sm text-sw-danger"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {isEditing ? (
                <Input
                  label={t('productForm.nameLabel')}
                  placeholder={t('productForm.namePlaceholder')}
                  value={form.name}
                  onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                  required
                />
              ) : (
                <SearchableProductInput
                  label={t('productForm.nameLabel')}
                  placeholder={t('productForm.namePlaceholder')}
                  value={form.name}
                  onChange={(val) => setForm((p) => ({ ...p, name: val }))}
                  onSelectExisting={(existing) =>
                    navigate(`/inventory/${existing._id}`)
                  }
                  helperText={t('productForm.nameSearchHelp')}
                  required
                />
              )}

              <Input
                label={t('productForm.skuLabel')}
                value={form.sku}
                helperText={
                  isEditing
                    ? t('productForm.lockedCodeHelp')
                    : t('productForm.autoCodeHelp')
                }
                readOnly
                disabled
              />

              <SearchableCategorySelect
                label={t('productForm.categoryLabel')}
                value={form.category}
                onChange={(val) => setForm((p) => ({ ...p, category: val }))}
                helperText={t('productForm.categoryHelp')}
                allowCreate
              />

              <Input
                label={t('productForm.brandLabel')}
                placeholder={t('productForm.brandPlaceholder')}
                value={form.brand}
                onChange={(e) => setForm((p) => ({ ...p, brand: e.target.value }))}
              />

              <div className="space-y-1 sm:col-span-2">
                <Select
                  label={t('productForm.unitLabel')}
                  value={form.unit}
                  onChange={(e) => setForm((p) => ({ ...p, unit: e.target.value }))}
                  options={unitOptions}
                />
                <p className="text-xs text-sw-muted">{t('productForm.unitHelp')}</p>
              </div>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="product-desc"
                className="block text-sm font-medium text-sw-charcoal"
              >
                {t('productForm.descLabel')}
              </label>
              <textarea
                id="product-desc"
                rows={3}
                value={form.description}
                onChange={(e) =>
                  setForm((p) => ({ ...p, description: e.target.value }))
                }
                placeholder={t('productForm.descPlaceholder')}
                className="w-full rounded-xl border border-sw-border bg-white px-3.5 py-2.5 text-sm text-sw-charcoal placeholder:text-sw-muted/75 focus:border-sw-forest focus:outline-none focus:ring-2 focus:ring-sw-forest/15"
              />
            </div>

            <div className="flex flex-wrap justify-end gap-3 pt-2">
              <Button variant="outline" onClick={() => navigate('/inventory')}>
                {t('common.cancel')}
              </Button>
              <Button
                type="submit"
                variant="primary"
                loading={submitting}
                leftIcon={<Save className="h-4 w-4" />}
              >
                {isEditing ? t('common.saveChanges') : t('productForm.createBtn')}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}

export default ProductFormPage;
