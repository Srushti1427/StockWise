import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, History } from 'lucide-react';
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
  Pagination,
  Table,
  TableSkeleton,
} from '../components/ui';
import { fetchSales } from '../services/salesService';
import { formatINR } from '../utils/currency';

/**
 * Paginated sales history page displaying FEFO batch allocations.
 */
function SalesHistoryPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [state, setState] = useState({
    loading: true,
    error: '',
    items: [],
    pagination: { page: 1, totalPages: 1, total: 0 },
  });
  const [page, setPage] = useState(1);

  const loadSales = useCallback(async () => {
    setState((p) => ({ ...p, loading: true, error: '' }));
    try {
      const res = await fetchSales({ page, limit: 10 });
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
        error: err.message || t('salesHistory.loadError'),
      }));
    }
  }, [page, t]);

  useEffect(() => {
    loadSales();
  }, [loadSales]);

  const columns = [
    {
      key: 'saleDate',
      label: t('salesHistory.colSaleDate'),
      render: (row) => new Date(row.saleDate).toLocaleDateString(),
    },
    {
      key: 'product',
      label: t('salesHistory.colProduct'),
      render: (row) => (
        <div>
          <p className="font-semibold text-sw-charcoal">{row.product?.name}</p>
          <p className="text-xs text-sw-muted">{row.product?.sku}</p>
        </div>
      ),
    },
    {
      key: 'quantitySold',
      label: t('salesHistory.colQtySold'),
      render: (row) => (
        <span className="font-medium">
          {row.quantitySold} {row.product?.unit}
        </span>
      ),
    },
    {
      key: 'totalAmount',
      label: t('salesHistory.colTotal'),
      render: (row) => (
        <span className="font-semibold text-sw-forest">
          {formatINR(row.totalAmount)}
        </span>
      ),
    },
    {
      key: 'allocations',
      label: t('salesHistory.colAllocations'),
      render: (row) => (
        <div className="flex flex-wrap gap-1.5">
          {(row.allocations || []).map((a) => (
            <Badge key={a.batchNumber} variant="mint">
              {a.batchNumber}: {a.quantity}
            </Badge>
          ))}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <Button
        variant="ghost"
        size="sm"
        onClick={() => navigate('/sales')}
        leftIcon={<ArrowLeft className="h-4 w-4" />}
      >
        {t('salesHistory.backToSales')}
      </Button>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <History className="h-5 w-5 text-sw-forest" />
            {t('salesHistory.title')}
          </CardTitle>
          <CardDescription>{t('salesHistory.subtitle')}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {state.loading ? (
            <TableSkeleton rows={5} />
          ) : state.error ? (
            <ErrorState description={state.error} onRetry={loadSales} />
          ) : (
            <>
              <Table
                columns={columns}
                data={state.items}
                keyField="_id"
                emptyState={
                  <EmptyState
                    title={t('salesHistory.noSales')}
                    description={t('salesHistory.noSalesDesc')}
                    actionLabel={t('salesHistory.recordSaleBtn')}
                    onAction={() => navigate('/sales')}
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
    </div>
  );
}

export default SalesHistoryPage;
