import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, Save } from 'lucide-react';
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
  Select,
  Table,
  Toast,
} from '../components/ui';
import { fetchBatchById, updateBatch } from '../services/inventoryService';
import { formatINR } from '../utils/currency';

const STATUS_OPTIONS = [
  { value: 'ACTIVE', label: 'ACTIVE' },
  { value: 'QUARANTINED', label: 'QUARANTINED' },
  { value: 'RECALLED', label: 'RECALLED' },
  { value: 'EXPIRED', label: 'EXPIRED' },
  { value: 'DEPLETED', label: 'DEPLETED' },
];

/**
 * Batch detail, status management, and batch-level stock movement history page.
 */
function BatchDetailPage() {
  const { t } = useTranslation();
  const { batchId } = useParams();
  const navigate = useNavigate();

  const [state, setState] = useState({
    loading: true,
    error: '',
    batch: null,
    movements: [],
  });
  const [status, setStatus] = useState('ACTIVE');
  const [adjustment, setAdjustment] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState({ visible: false, variant: 'success', title: '', message: '' });

  const loadBatch = useCallback(async () => {
    setState((p) => ({ ...p, loading: true, error: '' }));
    try {
      const res = await fetchBatchById(batchId);
      setState({
        loading: false,
        error: '',
        batch: res.data.batch,
        movements: res.data.movements || [],
      });
      setStatus(res.data.batch.status);
    } catch (err) {
      setState((p) => ({
        ...p,
        loading: false,
        error: err.message || t('batchDetail.loadError'),
      }));
    }
  }, [batchId, t]);

  useEffect(() => {
    loadBatch();
  }, [loadBatch]);

  const handleUpdate = async (event) => {
    event.preventDefault();
    setSaving(true);
    try {
      await updateBatch(batchId, {
        status,
        quantityAdjustment: adjustment ? Number(adjustment) : 0,
        notes: notes.trim() || undefined,
      });
      setAdjustment('');
      setNotes('');
      setToast({
        visible: true,
        variant: 'success',
        title: t('batchDetail.updatedTitle'),
        message: t('batchDetail.updatedMessage'),
      });
      loadBatch();
    } catch (err) {
      setToast({
        visible: true,
        variant: 'danger',
        title: t('batchDetail.updateFailedTitle'),
        message: err.message || t('batchDetail.updateFailedMessage'),
      });
    } finally {
      setSaving(false);
    }
  };

  if (state.loading) return <Loading fullScreen label={t('batchDetail.loading')} />;
  if (state.error) return <ErrorState description={state.error} onRetry={loadBatch} />;

  const { batch, movements } = state;

  const movementColumns = [
    {
      key: 'type',
      label: t('batchDetail.colType'),
      render: (row) => <Badge variant="mint">{row.type}</Badge>,
    },
    {
      key: 'quantity',
      label: t('batchDetail.colQty'),
      render: (row) => <span className="font-semibold">{row.quantity}</span>,
    },
    {
      key: 'balanceAfter',
      label: t('batchDetail.colBalance'),
      render: (row) => <span>{row.balanceAfter}</span>,
    },
    {
      key: 'flow',
      label: t('batchDetail.colFlow'),
      render: (row) => (
        <span className="text-xs sm:text-sm">
          {row.source} {row.destination ? `→ ${row.destination}` : ''}
        </span>
      ),
    },
    {
      key: 'movementDate',
      label: t('batchDetail.colDate'),
      render: (row) => (
        <span className="text-xs text-sw-muted">
          {new Date(row.movementDate).toLocaleString()}
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <Button
        variant="ghost"
        size="sm"
        onClick={() => navigate(`/inventory/${batch.product?._id || ''}`)}
        leftIcon={<ArrowLeft className="h-4 w-4" />}
      >
        {t('batchDetail.backToProduct')}
      </Button>

      {toast.visible && (
        <Toast
          visible={toast.visible}
          variant={toast.variant}
          title={toast.title}
          message={toast.message}
          onClose={() => setToast((p) => ({ ...p, visible: false }))}
        />
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-6">
          <CardHeader>
            <div className="flex items-center justify-between gap-2">
              <CardTitle>{t('batchDetail.batchTitle', { number: batch.batchNumber })}</CardTitle>
              <Badge variant={batch.status === 'ACTIVE' ? 'low' : 'medium'}>
                {batch.status}
              </Badge>
            </div>
            <CardDescription>
              {batch.product?.name} ({batch.product?.sku})
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2.5 text-sm">
            <div className="flex justify-between">
              <span className="text-sw-muted">{t('batchDetail.availableQty')}</span>
              <span className="font-bold text-sw-forest">
                {batch.currentQuantity} / {batch.initialQuantity} {batch.product?.unit}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-sw-muted">{t('batchDetail.costSellPrice')}</span>
              <span className="font-medium">
                {formatINR(batch.purchasePrice)} / {formatINR(batch.sellingPrice)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-sw-muted">{t('batchDetail.mfgDate')}</span>
              <span>{new Date(batch.manufacturingDate).toLocaleDateString()}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-sw-muted">{t('batchDetail.expiryDate')}</span>
              <span className="font-medium">{new Date(batch.expiryDate).toLocaleDateString()}</span>
            </div>
            {batch.supplier?.name && (
              <div className="flex justify-between">
                <span className="text-sw-muted">{t('batchDetail.supplier')}</span>
                <span>{batch.supplier.name}</span>
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-6">
          <CardHeader>
            <CardTitle>{t('batchDetail.statusAdjustTitle')}</CardTitle>
            <CardDescription>{t('batchDetail.statusAdjustDesc')}</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleUpdate} className="space-y-4">
              <Select
                label={t('batchDetail.batchStatusLabel')}
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                options={STATUS_OPTIONS}
              />
              <Input
                label={t('batchDetail.qtyAdjustmentLabel')}
                type="number"
                placeholder="0"
                value={adjustment}
                onChange={(e) => setAdjustment(e.target.value)}
              />
              <Input
                label={t('batchDetail.notesLabel')}
                placeholder={t('batchDetail.notesPlaceholder')}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
              <div className="flex justify-end">
                <Button
                  type="submit"
                  variant="primary"
                  loading={saving}
                  leftIcon={<Save className="h-4 w-4" />}
                >
                  {t('batchDetail.updateBatchBtn')}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>{t('batchDetail.historyTitle')}</CardTitle>
          <CardDescription>{t('batchDetail.historyDesc')}</CardDescription>
        </CardHeader>
        <CardContent>
          <Table
            columns={movementColumns}
            data={movements}
            keyField="_id"
            emptyState={<EmptyState title={t('batchDetail.noMovements')} />}
          />
        </CardContent>
      </Card>
    </div>
  );
}

export default BatchDetailPage;
