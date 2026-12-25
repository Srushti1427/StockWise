import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  AlertCircle,
  ArrowLeft,
  Calendar,
  Edit3,
  Layers,
  Plus,
} from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  EmptyState,
  ErrorState,
  Input,
  Loading,
  Modal,
  Table,
  Toast,
} from '../components/ui';
import { createBatch, fetchProductById } from '../services/inventoryService';
import { formatINR } from '../utils/currency';

const STATUS_BADGE = {
  ACTIVE: 'low',
  DEPLETED: 'neutral',
  EXPIRED: 'high',
  QUARANTINED: 'medium',
  RECALLED: 'high',
};

/**
 * Product detail page with individual batch listing and Add Batch modal.
 */
function ProductDetailPage() {
  const { t } = useTranslation();
  const { id } = useParams();
  const navigate = useNavigate();

  const [state, setState] = useState({
    loading: true,
    error: '',
    product: null,
    batches: [],
  });
  const [modalOpen, setModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const [toast, setToast] = useState({ visible: false, title: '', message: '' });

  const [batchForm, setBatchForm] = useState({
    batchNumber: '',
    initialQuantity: '',
    purchasePrice: '',
    sellingPrice: '',
    manufacturingDate: '',
    expiryDate: '',
    supplierName: '',
    supplierContact: '',
  });

  const loadProduct = useCallback(async () => {
    setState((prev) => ({ ...prev, loading: true, error: '' }));
    try {
      const res = await fetchProductById(id);
      setState({
        loading: false,
        error: '',
        product: res.data.product,
        batches: res.data.batches || [],
      });
    } catch (err) {
      setState((prev) => ({
        ...prev,
        loading: false,
        error: err.message || t('productDetail.loadError'),
      }));
    }
  }, [id, t]);

  useEffect(() => {
    loadProduct();
  }, [loadProduct]);

  const handleAddBatch = async (event) => {
    event.preventDefault();
    setFormError('');
    setSubmitting(true);

    try {
      await createBatch({
        productId: id,
        batchNumber: batchForm.batchNumber.trim(),
        initialQuantity: Number(batchForm.initialQuantity),
        purchasePrice: Number(batchForm.purchasePrice),
        sellingPrice: Number(batchForm.sellingPrice),
        manufacturingDate: batchForm.manufacturingDate,
        expiryDate: batchForm.expiryDate,
        supplier: {
          name: batchForm.supplierName.trim(),
          contact: batchForm.supplierContact.trim(),
        },
      });
      setModalOpen(false);
      setBatchForm({
        batchNumber: '',
        initialQuantity: '',
        purchasePrice: '',
        sellingPrice: '',
        manufacturingDate: '',
        expiryDate: '',
        supplierName: '',
        supplierContact: '',
      });
      setToast({
        visible: true,
        title: t('productDetail.batchAddedTitle'),
        message: t('productDetail.batchAddedMessage'),
      });
      loadProduct();
    } catch (err) {
      setFormError(err.message || t('productDetail.addBatchError'));
    } finally {
      setSubmitting(false);
    }
  };

  if (state.loading) return <Loading fullScreen label={t('productDetail.loading')} />;
  if (state.error) return <ErrorState description={state.error} onRetry={loadProduct} />;

  const { product, batches } = state;
  const totalAvailable = batches
    .filter((b) => b.status === 'ACTIVE' && new Date(b.expiryDate) > new Date())
    .reduce((sum, b) => sum + b.currentQuantity, 0);

  const batchColumns = [
    {
      key: 'batchNumber',
      label: t('productDetail.colBatchNumber'),
      render: (row) => (
        <Link
          to={`/inventory/batches/${row._id}`}
          className="font-semibold text-sw-forest hover:underline"
        >
          {row.batchNumber}
        </Link>
      ),
    },
    {
      key: 'quantity',
      label: t('productDetail.colAvailInit'),
      render: (row) => (
        <span className="font-medium">
          {row.currentQuantity} / {row.initialQuantity} {product.unit}
        </span>
      ),
    },
    {
      key: 'prices',
      label: t('productDetail.colCostSell'),
      render: (row) => (
        <span className="text-xs sm:text-sm">
          {formatINR(row.purchasePrice)} / {formatINR(row.sellingPrice)}
        </span>
      ),
    },
    {
      key: 'expiryDate',
      label: t('productDetail.colExpiry'),
      render: (row) => (
        <span className="inline-flex items-center gap-1.5 text-xs sm:text-sm">
          <Calendar className="h-3.5 w-3.5 text-sw-muted" />
          {new Date(row.expiryDate).toLocaleDateString()}
        </span>
      ),
    },
    {
      key: 'status',
      label: t('productDetail.colStatus'),
      render: (row) => {
        const msLeft = new Date(row.expiryDate).getTime() - Date.now();
        const daysLeft = Math.ceil(msLeft / (24 * 60 * 60 * 1000));
        if (row.status === 'EXPIRED' || daysLeft <= 0) {
          return <Badge variant="high">{t('stockStatus.expired')}</Badge>;
        }
        if (row.currentQuantity === 0 || row.status === 'DEPLETED') {
          return <Badge variant="neutral">{t('stockStatus.out')}</Badge>;
        }
        if (row.status === 'ACTIVE' && daysLeft <= 7) {
          return <Badge variant="medium">{t('stockStatus.expiringSoon')}</Badge>;
        }
        if (row.status === 'ACTIVE') {
          return <Badge variant="low">{t('stockStatus.available')}</Badge>;
        }
        return <Badge variant={STATUS_BADGE[row.status] || 'neutral'}>{row.status}</Badge>;
      },
    },
    {
      key: 'manage',
      label: t('productDetail.colManage'),
      render: (row) => (
        <Button
          variant="outline"
          size="sm"
          onClick={() => navigate(`/inventory/batches/${row._id}`)}
        >
          {t('common.details')}
        </Button>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button
          variant="ghost"
          size="sm"
          onClick={() => navigate('/inventory')}
          leftIcon={<ArrowLeft className="h-4 w-4" />}
        >
          {t('productDetail.backToInventory')}
        </Button>

        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            size="sm"
            leftIcon={<Edit3 className="h-4 w-4" />}
            onClick={() => navigate(`/inventory/${id}/edit`)}
          >
            {t('productDetail.editProduct')}
          </Button>
          <Button
            variant="primary"
            size="sm"
            leftIcon={<Plus className="h-4 w-4" />}
            onClick={() => setModalOpen(true)}
            disabled={!product.isActive}
          >
            {t('productDetail.addBatch')}
          </Button>
        </div>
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

      <Card>
        <CardHeader className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <CardTitle>{product.name}</CardTitle>
              <Badge variant={product.isActive ? 'low' : 'neutral'}>
                {product.isActive ? t('inventory.statusActive') : t('inventory.statusArchived')}
              </Badge>
            </div>
            <CardDescription>
              SKU: {product.sku} · {product.category} · {product.unit}
            </CardDescription>
          </div>

          <div className="rounded-xl bg-sw-mint/70 px-4 py-2 text-right">
            <p className="text-xs text-sw-muted">{t('productDetail.sellableFefoStock')}</p>
            <p className="text-lg font-bold text-sw-forest">
              {totalAvailable} {product.unit}
            </p>
          </div>
        </CardHeader>
        {product.description && (
          <CardContent>
            <p className="text-sm text-sw-muted">{product.description}</p>
          </CardContent>
        )}
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Layers className="h-5 w-5 text-sw-forest" />
            {t('productDetail.batchesTitle')}
          </CardTitle>
          <CardDescription>{t('productDetail.batchesDesc')}</CardDescription>
        </CardHeader>
        <CardContent>
          <Table
            columns={batchColumns}
            data={batches}
            keyField="_id"
            emptyState={
              <EmptyState
                title={t('productDetail.noBatches')}
                description={t('productDetail.noBatchesDesc')}
                actionLabel={t('productDetail.addFirstBatch')}
                onAction={() => setModalOpen(true)}
              />
            }
          />
        </CardContent>
      </Card>

      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={t('productDetail.modalTitle', { name: product.name })}
        description={t('productDetail.modalDesc')}
        maxWidth="max-w-xl"
      >
        <form onSubmit={handleAddBatch} className="space-y-4">
          {formError && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-sw-danger/30 bg-sw-danger/10 p-3 text-sm text-sw-danger"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{formError}</span>
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input
              label={t('productDetail.batchNumberLabel')}
              placeholder="BCH-2026-001"
              helperText={t('productDetail.batchNumberHelp')}
              value={batchForm.batchNumber}
              onChange={(e) =>
                setBatchForm((p) => ({ ...p, batchNumber: e.target.value }))
              }
              required
            />
            <Input
              label={t('productDetail.initialQtyLabel', { unit: product.unit })}
              type="number"
              min="1"
              step="1"
              placeholder="100"
              value={batchForm.initialQuantity}
              onChange={(e) =>
                setBatchForm((p) => ({ ...p, initialQuantity: e.target.value }))
              }
              required
            />
            <Input
              label={t('productDetail.purchasePriceLabel')}
              type="number"
              min="0"
              step="0.01"
              placeholder="2.50"
              helperText={t('productDetail.purchasePriceHelp')}
              value={batchForm.purchasePrice}
              onChange={(e) =>
                setBatchForm((p) => ({ ...p, purchasePrice: e.target.value }))
              }
              required
            />
            <Input
              label={t('productDetail.sellingPriceLabel')}
              type="number"
              min="0"
              step="0.01"
              placeholder="4.99"
              helperText={t('productDetail.sellingPriceHelp')}
              value={batchForm.sellingPrice}
              onChange={(e) =>
                setBatchForm((p) => ({ ...p, sellingPrice: e.target.value }))
              }
              required
            />
            <Input
              label={t('productDetail.mfgDateLabel')}
              type="date"
              value={batchForm.manufacturingDate}
              onChange={(e) =>
                setBatchForm((p) => ({ ...p, manufacturingDate: e.target.value }))
              }
              required
            />
            <Input
              label={t('productDetail.expiryDateLabel')}
              type="date"
              helperText={t('productDetail.expiryHelp')}
              value={batchForm.expiryDate}
              onChange={(e) =>
                setBatchForm((p) => ({ ...p, expiryDate: e.target.value }))
              }
              required
            />
            <Input
              label={t('productDetail.supplierNameLabel')}
              placeholder="FreshFarms Co."
              value={batchForm.supplierName}
              onChange={(e) =>
                setBatchForm((p) => ({ ...p, supplierName: e.target.value }))
              }
            />
            <Input
              label={t('productDetail.supplierContactLabel')}
              placeholder="orders@freshfarms.com"
              value={batchForm.supplierContact}
              onChange={(e) =>
                setBatchForm((p) => ({ ...p, supplierContact: e.target.value }))
              }
            />
          </div>

          <div className="flex justify-end gap-2.5 pt-2">
            <Button variant="outline" onClick={() => setModalOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button type="submit" variant="primary" loading={submitting}>
              {t('productDetail.saveBatch')}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export default ProductDetailPage;
