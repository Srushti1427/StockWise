import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ArrowLeftRight } from 'lucide-react';
import {
  Badge,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  EmptyState,
  ErrorState,
  Pagination,
  Select,
  Table,
  TableSkeleton,
} from '../components/ui';
import { fetchMovements } from '../services/salesService';

/**
 * Stock movement audit history page.
 */
function StockMovementsPage() {
  const { t } = useTranslation();
  const [state, setState] = useState({
    loading: true,
    error: '',
    items: [],
    pagination: { page: 1, totalPages: 1, total: 0 },
  });
  const [typeFilter, setTypeFilter] = useState('all');
  const [page, setPage] = useState(1);

  const movementTypeOptions = [
    { value: 'all', label: t('movements.allTypes') },
    { value: 'INITIAL_ADDITION', label: t('movements.types.INITIAL_ADDITION') },
    { value: 'SALE', label: t('movements.types.SALE') },
    { value: 'ADJUSTMENT', label: t('movements.types.ADJUSTMENT') },
    { value: 'DISPOSAL', label: t('movements.types.DISPOSAL') },
    { value: 'TRANSFER_OUT', label: t('movements.types.TRANSFER_OUT') },
    { value: 'TRANSFER_IN', label: t('movements.types.TRANSFER_IN') },
    { value: 'RETURN', label: t('movements.types.RETURN') },
  ];

  const loadMovements = useCallback(async () => {
    setState((p) => ({ ...p, loading: true, error: '' }));
    try {
      const res = await fetchMovements({ type: typeFilter, page, limit: 12 });
      setState({
        loading: false,
        error: '',
        items: res.data.items || [],
        pagination: res.data.pagination || { page: 1, totalPages: 1, total: 0 },
      });
    } catch (err) {
      setState((p) => ({
        ...p,
        loading: false,
        error: err.message || t('movements.loadError'),
      }));
    }
  }, [typeFilter, page, t]);

  useEffect(() => {
    loadMovements();
  }, [loadMovements]);

  const columns = [
    {
      key: 'movementDate',
      label: t('movements.colDate'),
      render: (row) => (
        <span className="text-xs text-sw-muted">
          {new Date(row.movementDate).toLocaleString()}
        </span>
      ),
    },
    {
      key: 'type',
      label: t('movements.colType'),
      render: (row) => (
        <Badge variant={row.type === 'DISPOSAL' ? 'high' : 'mint'}>
          {t(`movements.types.${row.type}`, { defaultValue: row.type })}
        </Badge>
      ),
    },
    {
      key: 'product',
      label: t('movements.colProductBatch'),
      render: (row) => (
        <div>
          <p className="font-semibold text-sw-charcoal">{row.product?.name}</p>
          <p className="text-xs text-sw-muted">
            {row.product?.sku ? `${row.product.sku} · ` : ''}
            {t('movements.batchPrefix', { number: row.batch?.batchNumber })}
          </p>
        </div>
      ),
    },
    {
      key: 'quantity',
      label: t('movements.colQtyBalance'),
      render: (row) => (
        <span className="font-medium">
          {t('movements.qtyBalance', { qty: row.quantity, balance: row.balanceAfter })}
        </span>
      ),
    },
    {
      key: 'flow',
      label: t('movements.colFlow'),
      render: (row) => (
        <span className="text-xs sm:text-sm">
          {row.source} {row.destination ? `→ ${row.destination}` : ''}
        </span>
      ),
    },
    {
      key: 'performedBy',
      label: t('movements.colUser'),
      render: (row) => (
        <span className="text-xs text-sw-muted">
          {row.performedBy?.fullName || '—'}
        </span>
      ),
    },
  ];

  return (
    <Card>
      <CardHeader className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <CardTitle className="flex items-center gap-2">
            <ArrowLeftRight className="h-5 w-5 text-sw-forest" />
            {t('movements.title')}
          </CardTitle>
          <CardDescription>{t('movements.subtitle')}</CardDescription>
        </div>

        <Select
          aria-label={t('movements.allTypes')}
          value={typeFilter}
          onChange={(e) => {
            setTypeFilter(e.target.value);
            setPage(1);
          }}
          containerClassName="sm:w-52"
          options={movementTypeOptions}
        />
      </CardHeader>

      <CardContent className="space-y-4">
        {state.loading ? (
          <TableSkeleton rows={6} />
        ) : state.error ? (
          <ErrorState description={state.error} onRetry={loadMovements} />
        ) : (
          <>
            <Table
              columns={columns}
              data={state.items}
              keyField="_id"
              emptyState={
                <EmptyState
                  title={t('movements.noMovements')}
                  description={t('movements.noMovementsDesc')}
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
  );
}

export default StockMovementsPage;
