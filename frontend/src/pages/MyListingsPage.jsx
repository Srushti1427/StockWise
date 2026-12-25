import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, Plus, XCircle } from 'lucide-react';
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
  Table,
  TableSkeleton,
  Toast,
} from '../components/ui';
import {
  closeSurplusListing,
  fetchMyListings,
} from '../services/marketplaceService';

/**
 * Seller's own surplus listings management page.
 */
function MyListingsPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [state, setState] = useState({ loading: true, error: '', items: [] });
  const [toast, setToast] = useState({ visible: false, variant: 'success', title: '', message: '' });

  const loadListings = useCallback(async () => {
    setState((p) => ({ ...p, loading: true, error: '' }));
    try {
      const res = await fetchMyListings();
      setState({ loading: false, error: '', items: res.data.items || [] });
    } catch (err) {
      setState({
        loading: false,
        error: err.message || t('myListings.loadError'),
        items: [],
      });
    }
  }, [t]);

  useEffect(() => {
    loadListings();
  }, [loadListings]);

  const handleClose = async (id) => {
    try {
      await closeSurplusListing(id);
      setToast({
        visible: true,
        variant: 'success',
        title: t('myListings.closedTitle'),
        message: t('myListings.closedMsg'),
      });
      loadListings();
    } catch (err) {
      setToast({
        visible: true,
        variant: 'danger',
        title: t('myListings.closeErrorTitle'),
        message: err.message || t('myListings.closeErrorMsg'),
      });
    }
  };

  const columns = [
    {
      key: 'product',
      label: t('myListings.colProductBatch'),
      render: (row) => (
        <div>
          <Link
            to={`/marketplace/${row._id}`}
            className="font-semibold text-sw-forest hover:underline"
          >
            {row.product?.name}
          </Link>
          <p className="text-xs text-sw-muted">{row.batch?.batchNumber}</p>
        </div>
      ),
    },
    {
      key: 'listingType',
      label: t('myListings.colType'),
      render: (row) => (
        <Badge variant={row.listingType === 'DONATION' ? 'low' : 'medium'}>
          {row.listingType}
        </Badge>
      ),
    },
    {
      key: 'quantities',
      label: t('myListings.colAvailReserved'),
      render: (row) => (
        <span className="text-xs sm:text-sm font-medium">
          {t('myListings.availReservedText', {
            avail: row.availableQuantity,
            reserved: row.reservedQuantity,
          })}
        </span>
      ),
    },
    {
      key: 'status',
      label: t('myListings.colStatus'),
      render: (row) => (
        <Badge variant={row.status === 'ACTIVE' ? 'low' : 'neutral'}>
          {row.status}
        </Badge>
      ),
    },
    {
      key: 'actions',
      label: t('myListings.colActions'),
      render: (row) =>
        row.status === 'ACTIVE' ? (
          <Button
            variant="outline"
            size="sm"
            leftIcon={<XCircle className="h-3.5 w-3.5 text-sw-danger" />}
            onClick={() => handleClose(row._id)}
          >
            {t('myListings.closeBtn')}
          </Button>
        ) : null,
    },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Button
          variant="ghost"
          size="sm"
          onClick={() => navigate('/marketplace')}
          leftIcon={<ArrowLeft className="h-4 w-4" />}
        >
          {t('myListings.backToMarketplace')}
        </Button>
        <Button
          variant="primary"
          size="sm"
          leftIcon={<Plus className="h-4 w-4" />}
          onClick={() => navigate('/marketplace/new')}
        >
          {t('myListings.createListingBtn')}
        </Button>
      </div>

      {toast.visible && (
        <Toast
          visible={toast.visible}
          variant={toast.variant}
          title={toast.title}
          message={toast.message}
          onClose={() => setToast((p) => ({ ...p, visible: false }))}
        />
      )}

      <Card>
        <CardHeader>
          <CardTitle>{t('myListings.title')}</CardTitle>
          <CardDescription>{t('myListings.subtitle')}</CardDescription>
        </CardHeader>
        <CardContent>
          {state.loading ? (
            <TableSkeleton rows={4} />
          ) : state.error ? (
            <ErrorState description={state.error} onRetry={loadListings} />
          ) : (
            <Table
              columns={columns}
              data={state.items}
              keyField="_id"
              emptyState={
                <EmptyState
                  title={t('myListings.noListings')}
                  description={t('myListings.noListingsDesc')}
                  actionLabel={t('myListings.createListingBtn')}
                  onAction={() => navigate('/marketplace/new')}
                />
              }
            />
          )}
        </CardContent>
      </Card>
    </div>
  );
}

export default MyListingsPage;
