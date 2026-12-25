import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  Calendar,
  MapPin,
  Plus,
  Search,
  Store,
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
  Pagination,
  Select,
  StatCardSkeleton,
} from '../components/ui';
import { useAuth } from '../hooks/useAuth';
import { ROLES } from '../utils/roles';
import { browseMarketplaceListings } from '../services/marketplaceService';
import { formatINR } from '../utils/currency';

/**
 * Surplus Marketplace browse page with search, category, type, and location filters.
 */
function MarketplacePage() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const isManager = user?.role === ROLES.BUSINESS_MANAGER;

  const defaultType =
    user?.role === ROLES.RECEIVING_BUSINESS
      ? 'SALE'
      : user?.role === ROLES.RECOVERY_ORGANIZATION
        ? 'DONATION'
        : 'all';

  const [search, setSearch] = useState(() => searchParams.get('search') || '');

  useEffect(() => {
    const q = searchParams.get('search') || '';
    if (q) {
      setSearch(q);
      setPage(1);
    }
  }, [searchParams]);
  const [category, setCategory] = useState('all');
  const [listingType, setListingType] = useState(defaultType);
  const [location, setLocation] = useState('');
  const [page, setPage] = useState(1);

  const [state, setState] = useState({
    loading: true,
    error: '',
    items: [],
    categories: [],
    pagination: { page: 1, totalPages: 1, total: 0 },
  });

  const loadListings = useCallback(async () => {
    setState((p) => ({ ...p, loading: true, error: '' }));
    try {
      const res = await browseMarketplaceListings({
        search: search.trim() || undefined,
        category,
        listingType,
        location: location.trim() || undefined,
        page,
        limit: 9,
      });
      setState({
        loading: false,
        error: '',
        items: res.data.items || [],
        categories: res.data.categories || [],
        pagination: res.data.pagination || { page: 1, totalPages: 1, total: 0 },
      });
    } catch (err) {
      setState((p) => ({
        ...p,
        loading: false,
        error: err.message || t('marketplace.loadError'),
      }));
    }
  }, [search, category, listingType, location, page, t]);

  useEffect(() => {
    loadListings();
  }, [loadListings]);

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Store className="h-5 w-5 text-sw-forest" />
              {t('marketplace.title')}
            </CardTitle>
            <CardDescription>{t('marketplace.subtitle')}</CardDescription>
          </div>

          {isManager && (
            <div className="flex flex-wrap gap-2">
              <Button
                variant="outline"
                onClick={() => navigate('/marketplace/my-listings')}
              >
                {t('marketplace.myListingsBtn')}
              </Button>
              <Button
                variant="primary"
                leftIcon={<Plus className="h-4 w-4" />}
                onClick={() => navigate('/marketplace/new')}
              >
                {t('marketplace.createListingBtn')}
              </Button>
            </div>
          )}
        </CardHeader>

        <CardContent className="space-y-5">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Input
              placeholder={t('marketplace.searchPlaceholder')}
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              leftIcon={<Search className="h-4 w-4" />}
            />
            <Select
              aria-label={t('marketplace.allCategories')}
              value={category}
              onChange={(e) => {
                setCategory(e.target.value);
                setPage(1);
              }}
              options={[
                { value: 'all', label: t('marketplace.allCategories') },
                ...state.categories.map((c) => ({ value: c, label: c })),
              ]}
            />
            <Select
              aria-label={t('marketplace.allTypes')}
              value={listingType}
              onChange={(e) => {
                setListingType(e.target.value);
                setPage(1);
              }}
              options={[
                { value: 'all', label: t('marketplace.allTypes') },
                { value: 'SALE', label: t('marketplace.saleListings') },
                { value: 'DONATION', label: t('marketplace.donationListings') },
              ]}
            />
            <Input
              placeholder={t('marketplace.locationPlaceholder')}
              value={location}
              onChange={(e) => {
                setLocation(e.target.value);
                setPage(1);
              }}
              leftIcon={<MapPin className="h-4 w-4" />}
            />
          </div>

          {state.loading ? (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
              {Array.from({ length: 6 }).map((_, idx) => (
                <StatCardSkeleton key={idx} />
              ))}
            </div>
          ) : state.error ? (
            <ErrorState description={state.error} onRetry={loadListings} />
          ) : state.items.length === 0 ? (
            <EmptyState
              icon={Store}
              title={t('marketplace.noListings')}
              description={t('marketplace.noListingsDesc')}
            />
          ) : (
            <>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                {state.items.map((item) => (
                  <Card key={item._id} hoverable className="flex flex-col justify-between">
                    <CardContent className="space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <Badge
                          variant={item.listingType === 'DONATION' ? 'low' : 'medium'}
                        >
                          {item.listingType}
                        </Badge>
                        <span className="text-sm font-bold text-sw-forest">
                          {item.listingType === 'DONATION'
                            ? t('marketplace.freeDonation')
                            : `${formatINR(item.pricePerUnit)} / ${item.product?.unit || t('common.units')}`}
                        </span>
                      </div>

                      <div>
                        <Link
                          to={`/marketplace/${item._id}`}
                          className="text-base font-bold text-sw-charcoal hover:text-sw-forest hover:underline"
                        >
                          {item.product?.name}
                        </Link>
                        <p className="text-xs text-sw-muted">
                          {item.category} · {item.batch?.batchNumber}
                        </p>
                      </div>

                      <div className="space-y-1.5 text-xs text-sw-muted pt-1">
                        <p className="flex items-center justify-between">
                          <span>{t('marketplace.available')}</span>
                          <span className="font-semibold text-sw-charcoal">
                            {item.availableQuantity} {item.product?.unit}
                          </span>
                        </p>
                        <p className="flex items-center justify-between">
                          <span className="inline-flex items-center gap-1">
                            <Calendar className="h-3.5 w-3.5" />
                            {t('marketplace.batchExpires')}
                          </span>
                          <span className="font-medium text-sw-charcoal">
                            {new Date(item.batchExpiryDate).toLocaleDateString()}
                          </span>
                        </p>
                        <p className="flex items-center justify-between">
                          <span>{t('marketplace.seller')}</span>
                          <span className="font-medium text-sw-charcoal truncate max-w-[160px]">
                            {item.seller?.organizationName}
                          </span>
                        </p>
                        {(item.location?.city || item.location?.state) && (
                          <p className="flex items-center justify-between">
                            <span className="inline-flex items-center gap-1">
                              <MapPin className="h-3.5 w-3.5" />
                              {t('marketplace.location')}
                            </span>
                            <span>
                              {[item.location.city, item.location.state]
                                .filter(Boolean)
                                .join(', ')}
                            </span>
                          </p>
                        )}
                      </div>
                    </CardContent>

                    <div className="border-t border-sw-border/70 px-5 py-3">
                      <Button
                        variant="outline"
                        fullWidth
                        size="sm"
                        onClick={() => navigate(`/marketplace/${item._id}`)}
                      >
                        {t('marketplace.viewAndRequestBtn')}
                      </Button>
                    </div>
                  </Card>
                ))}
              </div>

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

export default MarketplacePage;
