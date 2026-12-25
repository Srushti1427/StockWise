import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  Archive,
  Boxes,
  Edit3,
  Eye,
  Plus,
  Search,
} from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  Input,
  Pagination,
  SearchableCategorySelect,
  Select,
  Table,
  TableSkeleton,
  Toast,
} from '../components/ui';
import { archiveProduct, fetchProducts } from '../services/inventoryService';
import { getFriendlyErrorMessage } from '../utils/friendlyError';

/**
 * Inventory list page with search, category/status filters, pagination, and product actions.
 */
function InventoryListPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [state, setState] = useState({
    loading: true,
    error: '',
    items: [],
    categories: [],
    pagination: { page: 1, totalPages: 1, total: 0 },
  });
  const [search, setSearch] = useState(() => searchParams.get('search') || '');

  useEffect(() => {
    const q = searchParams.get('search') || '';
    if (q) {
      setSearch(q);
      setPage(1);
    }
  }, [searchParams]);
  const [category, setCategory] = useState('all');
  const [status, setStatus] = useState('active');
  const [page, setPage] = useState(1);
  const [confirmTarget, setConfirmTarget] = useState(null);
  const [archiving, setArchiving] = useState(false);
  const [toast, setToast] = useState({ visible: false, title: '', message: '', variant: 'success' });

  const loadProducts = useCallback(async () => {
    setState((prev) => ({ ...prev, loading: true, error: '' }));
    try {
      const res = await fetchProducts({
        search: search.trim() || undefined,
        category,
        status,
        page,
        limit: 8,
      });
      setState({
        loading: false,
        error: '',
        items: res.data.items || [],
        categories: res.data.categories || [],
        pagination: res.data.pagination || { page: 1, totalPages: 1, total: 0 },
      });
    } catch (err) {
      setState((prev) => ({
        ...prev,
        loading: false,
        error: getFriendlyErrorMessage(err, t, 'inventory.loadError'),
      }));
    }
  }, [search, category, status, page, t]);

  useEffect(() => {
    loadProducts();
  }, [loadProducts]);

  const handleConfirmArchive = async () => {
    if (!confirmTarget) return;
    setArchiving(true);
    try {
      await archiveProduct(confirmTarget._id);
      setToast({
        visible: true,
        variant: 'success',
        title: t('inventory.archivedTitle'),
        message: t('inventory.archivedMessage', { name: confirmTarget.name }),
      });
      setConfirmTarget(null);
      loadProducts();
    } catch (err) {
      setToast({
        visible: true,
        variant: 'danger',
        title: t('inventory.archiveFailedTitle'),
        message: getFriendlyErrorMessage(err, t, 'inventory.archiveFailedMessage'),
      });
    } finally {
      setArchiving(false);
    }
  };

  const columns = [
    {
      key: 'name',
      label: t('inventory.colProduct'),
      render: (row) => (
        <div>
          <Link
            to={`/inventory/${row._id}`}
            className="font-semibold text-sw-forest hover:underline"
          >
            {row.name}
          </Link>
          <p className="text-xs text-sw-muted">
            SKU: {row.sku} · {t(`categories.${row.category}`, { defaultValue: row.category })}
            {row.brand ? ` · ${row.brand}` : ''}
          </p>
        </div>
      ),
    },
    {
      key: 'totalBatches',
      label: t('inventory.colBatches'),
      render: (row) => <span>{row.totalBatches}</span>,
    },
    {
      key: 'sellableQuantity',
      label: t('inventory.colSellableStock'),
      render: (row) => (
        <div className="space-y-1">
          <span className="font-semibold text-sw-charcoal">
            {row.sellableQuantity} {row.unit}
          </span>
          <div>
            {row.sellableQuantity === 0 ? (
              <Badge variant="high">{t('stockStatus.out')}</Badge>
            ) : row.sellableQuantity <= 10 ? (
              <Badge variant="medium">{t('stockStatus.low')}</Badge>
            ) : (
              <Badge variant="low">{t('stockStatus.available')}</Badge>
            )}
          </div>
        </div>
      ),
    },
    {
      key: 'isActive',
      label: t('inventory.colStatus'),
      render: (row) => (
        <Badge variant={row.isActive ? 'low' : 'neutral'}>
          {row.isActive ? t('inventory.statusActive') : t('inventory.statusArchived')}
        </Badge>
      ),
    },
    {
      key: 'actions',
      label: t('inventory.colActions'),
      render: (row) => (
        <div className="flex flex-wrap items-center gap-1.5">
          <Button
            variant="outline"
            size="sm"
            onClick={() => navigate(`/inventory/${row._id}`)}
            leftIcon={<Eye className="h-3.5 w-3.5" />}
          >
            {t('inventory.batchesBtn')}
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => navigate(`/inventory/${row._id}/edit`)}
            leftIcon={<Edit3 className="h-3.5 w-3.5" />}
          >
            {t('common.edit')}
          </Button>
          {row.isActive && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setConfirmTarget(row)}
              leftIcon={<Archive className="h-3.5 w-3.5 text-sw-danger" />}
            >
              {t('common.archive')}
            </Button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      {toast.visible && (
        <Toast
          visible={toast.visible}
          variant={toast.variant}
          title={toast.title}
          message={toast.message}
          onClose={() => setToast((prev) => ({ ...prev, visible: false }))}
        />
      )}

      <Card>
        <CardHeader className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Boxes className="h-5 w-5 text-sw-forest" />
              {t('inventory.title')}
            </CardTitle>
            <CardDescription>{t('inventory.subtitle')}</CardDescription>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" onClick={() => navigate('/movements')}>
              {t('inventory.stockMovements')}
            </Button>
            <Button
              variant="primary"
              leftIcon={<Plus className="h-4 w-4" />}
              onClick={() => navigate('/inventory/new')}
            >
              {t('inventory.addProduct')}
            </Button>
          </div>
        </CardHeader>

        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Input
              placeholder={t('inventory.searchPlaceholder')}
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              leftIcon={<Search className="h-4 w-4" />}
              containerClassName="lg:col-span-2"
            />
            <SearchableCategorySelect
              value={category}
              onChange={(val) => {
                setCategory(val);
                setPage(1);
              }}
              includeAllOption
            />
            <Select
              aria-label={t('inventory.allStatuses')}
              value={status}
              onChange={(e) => {
                setStatus(e.target.value);
                setPage(1);
              }}
              options={[
                { value: 'active', label: t('inventory.activeProducts') },
                { value: 'archived', label: t('inventory.archived') },
                { value: 'all', label: t('inventory.allStatuses') },
              ]}
            />
          </div>

          {state.loading ? (
            <TableSkeleton rows={5} />
          ) : state.error ? (
            <ErrorState description={state.error} onRetry={loadProducts} />
          ) : (
            <>
              <Table
                columns={columns}
                data={state.items}
                keyField="_id"
                emptyState={
                  <EmptyState
                    icon={Boxes}
                    title={t('inventory.noProducts')}
                    description={t('inventory.noProductsDesc')}
                    actionLabel={t('inventory.addProduct')}
                    onAction={() => navigate('/inventory/new')}
                  />
                }
              />
              <Pagination
                currentPage={state.pagination.page}
                totalPages={state.pagination.totalPages}
                totalItems={state.pagination.total}
                onPageChange={setPage}
              />
            </>
          )}
        </CardContent>
      </Card>

      <ConfirmDialog
        isOpen={Boolean(confirmTarget)}
        onClose={() => setConfirmTarget(null)}
        onConfirm={handleConfirmArchive}
        title={t('inventory.archiveConfirmTitle')}
        message={t('inventory.archiveConfirmMsg', { name: confirmTarget?.name || '' })}
        confirmLabel={t('inventory.archiveConfirmBtn')}
        variant="danger"
        loading={archiving}
      />
    </div>
  );
}

export default InventoryListPage;
