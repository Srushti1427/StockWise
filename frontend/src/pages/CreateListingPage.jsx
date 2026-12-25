import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AlertCircle, ArrowLeft, Plus } from 'lucide-react';
import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
  Loading,
  Select,
} from '../components/ui';
import { fetchProductById, fetchProducts } from '../services/inventoryService';
import { createSurplusListing } from '../services/marketplaceService';

/**
 * Create Surplus Listing page for BUSINESS_MANAGER.
 */
function CreateListingPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [products, setProducts] = useState([]);
  const [batches, setBatches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const [form, setForm] = useState({
    productId: '',
    batchId: '',
    listingType: 'SALE',
    availableQuantity: '',
    pricePerUnit: '',
    pickupInfo: '',
    closingDate: '',
    description: '',
    foodSafetyConfirmed: false,
  });

  const loadProducts = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetchProducts({ status: 'active', limit: 50 });
      const items = res.data.items || [];
      setProducts(items);
      if (items.length > 0) {
        setForm((p) => ({ ...p, productId: items[0]._id }));
      }
    } catch (err) {
      setError(err.message || t('createListing.loadError'));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    loadProducts();
  }, [loadProducts]);

  useEffect(() => {
    if (!form.productId) return;
    async function loadBatches() {
      try {
        const res = await fetchProductById(form.productId);
        const now = new Date();
        const eligible = (res.data.batches || []).filter(
          (b) => b.status === 'ACTIVE' && b.currentQuantity > 0 && new Date(b.expiryDate) > now
        );
        setBatches(eligible);
        setForm((p) => ({
          ...p,
          batchId: eligible[0]?._id || '',
        }));
      } catch {
        setBatches([]);
      }
    }
    loadBatches();
  }, [form.productId]);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await createSurplusListing({
        productId: form.productId,
        batchId: form.batchId,
        listingType: form.listingType,
        availableQuantity: Number(form.availableQuantity),
        pricePerUnit: form.listingType === 'DONATION' ? 0 : Number(form.pricePerUnit),
        pickupInfo: form.pickupInfo.trim(),
        closingDate: form.closingDate,
        description: form.description.trim(),
        foodSafetyConfirmed: form.foodSafetyConfirmed,
      });
      navigate(`/marketplace/${res.data.listing._id}`, { replace: true });
    } catch (err) {
      setError(err.message || t('createListing.createError'));
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <Loading fullScreen label={t('createListing.loading')} />;

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <Button
        variant="ghost"
        size="sm"
        onClick={() => navigate('/marketplace')}
        leftIcon={<ArrowLeft className="h-4 w-4" />}
      >
        {t('createListing.backToMarketplace')}
      </Button>

      <Card>
        <CardHeader>
          <CardTitle>{t('createListing.title')}</CardTitle>
          <CardDescription>{t('createListing.subtitle')}</CardDescription>
        </CardHeader>

        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            {error && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-xl border border-sw-danger/30 bg-sw-danger/10 p-3 text-sm text-sw-danger"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Select
                label={t('createListing.productLabel')}
                value={form.productId}
                onChange={(e) => setForm((p) => ({ ...p, productId: e.target.value }))}
                options={products.map((p) => ({ value: p._id, label: p.name }))}
              />

              <Select
                label={t('createListing.batchLabel')}
                value={form.batchId}
                onChange={(e) => setForm((p) => ({ ...p, batchId: e.target.value }))}
                options={
                  batches.length
                    ? batches.map((b) => ({
                        value: b._id,
                        label: `${b.batchNumber} (${b.currentQuantity} · ${new Date(
                          b.expiryDate
                        ).toLocaleDateString()})`,
                      }))
                    : [{ value: '', label: t('createListing.noEligibleBatches') }]
                }
              />

              <Select
                label={t('createListing.listingTypeLabel')}
                value={form.listingType}
                onChange={(e) => setForm((p) => ({ ...p, listingType: e.target.value }))}
                options={[
                  { value: 'SALE', label: t('createListing.typeSale') },
                  { value: 'DONATION', label: t('createListing.typeDonation') },
                ]}
              />

              <Input
                label={t('createListing.qtyLabel')}
                type="number"
                min="1"
                step="1"
                value={form.availableQuantity}
                onChange={(e) =>
                  setForm((p) => ({ ...p, availableQuantity: e.target.value }))
                }
                required
              />

              {form.listingType === 'SALE' && (
                <Input
                  label={t('createListing.priceLabel')}
                  type="number"
                  min="0"
                  step="0.01"
                  value={form.pricePerUnit}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, pricePerUnit: e.target.value }))
                  }
                  required
                />
              )}

              <Input
                label={t('createListing.closingDateLabel')}
                type="date"
                value={form.closingDate}
                onChange={(e) =>
                  setForm((p) => ({ ...p, closingDate: e.target.value }))
                }
                required
              />
            </div>

            <Input
              label={t('createListing.pickupLabel')}
              placeholder={t('createListing.pickupPlaceholder')}
              value={form.pickupInfo}
              onChange={(e) => setForm((p) => ({ ...p, pickupInfo: e.target.value }))}
              required
            />

            <Input
              label={t('createListing.descLabel')}
              placeholder={t('createListing.descPlaceholder')}
              value={form.description}
              onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
            />

            {form.listingType === 'DONATION' && (
              <label className="flex items-start gap-2.5 rounded-xl border border-sw-border bg-sw-mint/50 p-3 text-xs sm:text-sm text-sw-charcoal cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.foodSafetyConfirmed}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, foodSafetyConfirmed: e.target.checked }))
                  }
                  className="mt-1 h-4 w-4 accent-sw-forest"
                />
                <span>{t('createListing.foodSafetyConfirm')}</span>
              </label>
            )}

            <div className="flex justify-end gap-2.5 pt-2">
              <Button variant="outline" onClick={() => navigate('/marketplace')}>
                {t('common.cancel')}
              </Button>
              <Button
                type="submit"
                variant="primary"
                loading={submitting}
                disabled={!form.batchId}
                leftIcon={<Plus className="h-4 w-4" />}
              >
                {t('createListing.publishBtn')}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}

export default CreateListingPage;
