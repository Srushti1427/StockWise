import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowLeftRight, Eye } from 'lucide-react';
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
  Select,
  Table,
  TableSkeleton,
} from '../components/ui';
import { useAuth } from '../hooks/useAuth';
import { ROLES } from '../utils/roles';
import { fetchTransfers } from '../services/marketplaceService';

const STATUS_BADGE = {
  PENDING: 'medium',
  APPROVED: 'sage',
  COMPLETED: 'low',
  REJECTED: 'high',
  CANCELLED: 'neutral',
};

/**
 * Incoming requests (for BUSINESS_MANAGER) and Outgoing requests (for Receivers).
 */
function TransfersPage() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const navigate = useNavigate();
  const isSeller = user?.role === ROLES.BUSINESS_MANAGER;

  const [statusFilter, setStatusFilter] = useState('all');
  const [state, setState] = useState({ loading: true, error: '', items: [] });

  const loadTransfers = useCallback(async () => {
    setState((p) => ({ ...p, loading: true, error: '' }));
    try {
      const res = await fetchTransfers({ status: statusFilter });
      setState({ loading: false, error: '', items: res.data.items || [] });
    } catch (err) {
      setState({
        loading: false,
        error: err.message || t('transfers.loadError'),
        items: [],
      });
    }
  }, [statusFilter, t]);

  useEffect(() => {
    loadTransfers();
  }, [loadTransfers]);

  const columns = [
    {
      key: 'product',
      label: t('transfers.colProductBatch'),
      render: (row) => (
        <div>
          <p className="font-semibold text-sw-charcoal">{row.product?.name}</p>
          <p className="text-xs text-sw-muted">
            {row.product?.sku ? `${row.product.sku} · ` : ''}
            {row.batch?.batchNumber} · {row.listingType}
          </p>
        </div>
      ),
    },
    {
      key: 'partner',
      label: isSeller ? t('transfers.colRequestingOrg') : t('transfers.colSellerOrg'),
      render: (row) => (
        <span className="font-medium">
          {isSeller
            ? row.requester?.organizationName
            : row.seller?.organizationName}
        </span>
      ),
    },
    {
      key: 'requestedQuantity',
      label: t('transfers.colQuantity'),
      render: (row) => (
        <span className="font-semibold">
          {row.requestedQuantity} {row.product?.unit}
        </span>
      ),
    },
    {
      key: 'status',
      label: t('transfers.colStatus'),
      render: (row) => (
        <Badge variant={STATUS_BADGE[row.status] || 'neutral'}>{row.status}</Badge>
      ),
    },
    {
      key: 'handoverStatus',
      label: t('transfers.colHandover'),
      render: (row) => (
        <span className="text-xs text-sw-muted">
          {row.handoverStatus?.replace(/_/g, ' ')}
        </span>
      ),
    },
    {
      key: 'actions',
      label: t('transfers.colDetails'),
      render: (row) => (
        <Button
          variant="outline"
          size="sm"
          leftIcon={<Eye className="h-3.5 w-3.5" />}
          onClick={() => navigate(`/transfers/${row._id}`)}
        >
          {t('common.manage')}
        </Button>
      ),
    },
  ];

  return (
    <Card>
      <CardHeader className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <CardTitle className="flex items-center gap-2">
            <ArrowLeftRight className="h-5 w-5 text-sw-forest" />
            {isSeller ? t('transfers.incomingTitle') : t('transfers.outgoingTitle')}
          </CardTitle>
          <CardDescription>
            {isSeller ? t('transfers.incomingDesc') : t('transfers.outgoingDesc')}
          </CardDescription>
        </div>

        <Select
          aria-label={t('transfers.allStatuses')}
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          containerClassName="sm:w-48"
          options={[
            { value: 'all', label: t('transfers.allStatuses') },
            { value: 'PENDING', label: t('transfers.statusPending') },
            { value: 'APPROVED', label: t('transfers.statusApproved') },
            { value: 'COMPLETED', label: t('transfers.statusCompleted') },
            { value: 'REJECTED', label: t('transfers.statusRejected') },
            { value: 'CANCELLED', label: t('transfers.statusCancelled') },
          ]}
        />
      </CardHeader>

      <CardContent>
        {state.loading ? (
          <TableSkeleton rows={5} />
        ) : state.error ? (
          <ErrorState description={state.error} onRetry={loadTransfers} />
        ) : (
          <Table
            columns={columns}
            data={state.items}
            keyField="_id"
            emptyState={
              <EmptyState
                icon={ArrowLeftRight}
                title={t('transfers.emptyTitle')}
                description={
                  isSeller
                    ? t('transfers.emptyIncomingDesc')
                    : t('transfers.emptyOutgoingDesc')
                }
                actionLabel={!isSeller ? t('transfers.browseMarketplaceBtn') : undefined}
                onAction={!isSeller ? () => navigate('/marketplace') : undefined}
              />
            }
          />
        )}
      </CardContent>
    </Card>
  );
}

export default TransfersPage;
