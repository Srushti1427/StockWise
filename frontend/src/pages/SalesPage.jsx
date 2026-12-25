import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AlertCircle, CheckCircle2, History, ShoppingBag } from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  ConfirmDialog,
  HelpTooltip,
  Input,
  Loading,
  Select,
  Toast,
} from '../components/ui';
import { fetchProducts } from '../services/inventoryService';
import { fetchSales, recordSale } from '../services/salesService';
import { getFriendlyErrorMessage } from '../utils/friendlyError';
import { formatINR } from '../utils/currency';

/**
 * Sales recording & billing page with automatic FEFO batch allocation.
 */
function SalesPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [products, setProducts] = useState([]);
  const [recentSales, setRecentSales] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [lastSale, setLastSale] = useState(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [toast, setToast] = useState({ visible: false, title: '', message: '' });

  const todayStr = new Date().toISOString().slice(0, 10);
  const [form, setForm] = useState({
    productId: '',
    quantitySold: '',
    salePrice: '',
    saleDate: todayStr,
    notes: '',
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [prodRes, salesRes] = await Promise.all([
        fetchProducts({ status: 'active', limit: 50 }),
        fetchSales({ page: 1, limit: 5 }),
      ]);
      const items = prodRes.data.items || [];
      setProducts(items);
      setRecentSales(salesRes.data.items || []);
      if (items.length > 0 && !form.productId) {
        setForm((prev) => ({ ...prev, productId: items[0]._id }));
      }
    } catch (err) {
      setError(err.message || t('sales.loadError'));
    } finally {
      setLoading(false);
    }
  }, [form.productId, t]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const selectedProduct = useMemo(
    () => products.find((p) => p._id === form.productId) || null,
    [products, form.productId]
  );

  const handleFormSubmit = (event) => {
    event.preventDefault();
    setError('');
    setConfirmOpen(true);
  };

  const handleConfirmSale = async () => {
    setConfirmOpen(false);
    setSubmitting(true);

    try {
      const res = await recordSale({
        productId: form.productId,
        quantitySold: Number(form.quantitySold),
        salePrice: Number(form.salePrice),
        saleDate: form.saleDate,
        notes: form.notes.trim(),
      });
      setLastSale(res.data.sale);
      setForm((prev) => ({ ...prev, quantitySold: '', notes: '' }));
      setToast({
        visible: true,
        title: t('sales.saleRecordedTitle'),
        message: t('sales.saleRecordedMessage', {
          count: res.data.sale.allocations.length,
        }),
      });
      loadData();
    } catch (err) {
      setError(getFriendlyErrorMessage(err, t, 'sales.recordError'));
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <Loading fullScreen label={t('sales.loading')} />;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-end gap-2">
        <Button
          variant="outline"
          leftIcon={<History className="h-4 w-4" />}
          onClick={() => navigate('/sales/history')}
        >
          {t('sales.salesHistoryBtn')}
        </Button>
        <Button variant="outline" onClick={() => navigate('/movements')}>
          {t('sales.stockMovementsBtn')}
        </Button>
      </div>

      {toast.visible && (
        <Toast
          visible={toast.visible}
          variant="success"
          title={toast.title}
          message={toast.message}
          onClose={() => setToast((p) => ({ ...p, visible: false }))}
        />
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Record Sale Form */}
        <Card className="lg:col-span-7">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <ShoppingBag className="h-5 w-5 text-sw-forest" />
              {t('sales.recordTitle')}
              <HelpTooltip text={t('sales.fefoSimpleTip')} />
            </CardTitle>
            <CardDescription>{t('sales.recordDesc')}</CardDescription>
          </CardHeader>
          <CardContent>
            {products.length === 0 ? (
              <p className="text-sm text-sw-muted">{t('sales.noActiveProducts')}</p>
            ) : (
              <form onSubmit={handleFormSubmit} className="space-y-4">
                {error && (
                  <div
                    role="alert"
                    className="flex items-start gap-2 rounded-xl border border-sw-danger/30 bg-sw-danger/10 p-3 text-sm text-sw-danger"
                  >
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>{error}</span>
                  </div>
                )}

                <Select
                  label={t('sales.selectProduct')}
                  value={form.productId}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, productId: e.target.value }))
                  }
                  options={products.map((p) => ({
                    value: p._id,
                    label: t('sales.productOption', {
                      name: p.name,
                      qty: p.sellableQuantity,
                      unit: p.unit,
                    }),
                  }))}
                />

                {selectedProduct && (
                  <div className="flex items-center justify-between rounded-xl bg-sw-mint/70 px-4 py-2.5 text-sm">
                    <span className="text-sw-muted">{t('sales.availableStock')}</span>
                    <span className="font-bold text-sw-forest">
                      {selectedProduct.sellableQuantity} {selectedProduct.unit}
                    </span>
                  </div>
                )}

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                  <Input
                    label={t('sales.qtySoldLabel')}
                    type="number"
                    min="1"
                    step="1"
                    placeholder="10"
                    value={form.quantitySold}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, quantitySold: e.target.value }))
                    }
                    required
                  />
                  <Input
                    label={t('sales.unitPriceLabel')}
                    type="number"
                    min="0"
                    step="0.01"
                    placeholder="4.99"
                    value={form.salePrice}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, salePrice: e.target.value }))
                    }
                    required
                  />
                  <Input
                    label={t('sales.saleDateLabel')}
                    type="date"
                    value={form.saleDate}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, saleDate: e.target.value }))
                    }
                    required
                  />
                </div>

                <Input
                  label={t('sales.notesLabel')}
                  placeholder={t('sales.notesPlaceholder')}
                  value={form.notes}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, notes: e.target.value }))
                  }
                />

                <div className="flex justify-end pt-2">
                  <Button type="submit" variant="primary" loading={submitting}>
                    {t('sales.recordSaleBtn')}
                  </Button>
                </div>
              </form>
            )}
          </CardContent>
        </Card>

        {/* FEFO Allocation Result & Recent Sales */}
        <div className="space-y-6 lg:col-span-5">
          {lastSale && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-sw-forest">
                  <CheckCircle2 className="h-5 w-5" />
                  {t('sales.latestFefoTitle')}
                </CardTitle>
                <CardDescription>
                  {t('sales.latestFefoSummary', {
                    qty: lastSale.quantitySold,
                    total: formatINR(lastSale.totalAmount),
                  })}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-2">
                {lastSale.allocations.map((alloc) => (
                  <div
                    key={alloc.batchNumber}
                    className="flex items-center justify-between rounded-xl bg-sw-bg px-3.5 py-2 text-xs sm:text-sm"
                  >
                    <span className="font-semibold text-sw-charcoal">
                      {alloc.batchNumber}
                    </span>
                    <span className="text-sw-muted">
                      {t('sales.expLabel', {
                        date: new Date(alloc.expiryDate).toLocaleDateString(),
                      })}
                    </span>
                    <Badge variant="low">
                      {t('sales.unitsBadge', { qty: alloc.quantity })}
                    </Badge>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}

          <Card>
            <CardHeader>
              <CardTitle>{t('sales.recentSalesTitle')}</CardTitle>
              <CardDescription>{t('sales.recentSalesDesc')}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-2.5">
              {recentSales.length === 0 ? (
                <p className="text-sm text-sw-muted">{t('sales.noSalesYet')}</p>
              ) : (
                recentSales.map((sale) => (
                  <div
                    key={sale._id}
                    className="flex items-center justify-between rounded-xl border border-sw-border/70 px-3.5 py-2.5 text-sm"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-sw-charcoal">
                        {sale.product?.name}
                      </p>
                      <p className="text-xs text-sw-muted">
                        {sale.product?.sku ? `${sale.product.sku} · ` : ''}
                        {sale.quantitySold} {sale.product?.unit} ·{' '}
                        {new Date(sale.saleDate).toLocaleDateString()}
                      </p>
                    </div>
                    <span className="font-bold text-sw-forest">
                      {formatINR(sale.totalAmount)}
                    </span>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      <ConfirmDialog
        isOpen={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        onConfirm={handleConfirmSale}
        title={t('sales.saleConfirmTitle')}
        message={t('sales.saleConfirmMsg', {
          qty: form.quantitySold || 0,
          unit: selectedProduct?.unit || t('common.units'),
          name: selectedProduct?.name || '',
          total: formatINR(Number(form.quantitySold || 0) * Number(form.salePrice || 0)),
        })}
        confirmLabel={t('sales.saleConfirmBtn')}
        loading={submitting}
      />
    </div>
  );
}

export default SalesPage;
