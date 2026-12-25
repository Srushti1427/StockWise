import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AlertCircle, ArrowLeft, Calendar, MapPin, Send } from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  ErrorState,
  Input,
  Loading,
  Toast,
} from '../components/ui';
import { useAuth } from '../hooks/useAuth';
import { ROLES } from '../utils/roles';
import {
  createTransferRequest,
  fetchMarketplaceListingById,
} from '../services/marketplaceService';
import { formatINR } from '../utils/currency';

/**
 * Surplus listing detail page with role-eligible transfer request form.
 */
function ListingDetailPage() {
  const { t } = useTranslation();
  const { id } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();

  const [state, setState] = useState({ loading: true, error: '', listing: null });
  const [quantity, setQuantity] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const [toast, setToast] = useState({ visible: false, title: '', message: '' });

  const loadListing = useCallback(async () => {
    setState((p) => ({ ...p, loading: true, error: '' }));
    try {
      const res = await fetchMarketplaceListingById(id);
      setState({ loading: false, error: '', listing: res.data.listing });
    } catch (err) {
      setState({
        loading: false,
        error: err.message || t('listingDetail.loadError'),
        listing: null,
      });
    }
  }, [id, t]);

  useEffect(() => {
    loadListing();
  }, [loadListing]);

  if (state.loading) return <Loading fullScreen label={t('listingDetail.loading')} />;
  if (state.error) return <ErrorState description={state.error} onRetry={loadListing} />;

  const { listing } = state;
  const isOwner = String(listing.seller?._id || listing.seller) === String(user?._id);
  const canRequest =
    !isOwner &&
    ((user?.role === ROLES.RECEIVING_BUSINESS && listing.listingType === 'SALE') ||
      (user?.role === ROLES.RECOVERY_ORGANIZATION &&
        listing.listingType === 'DONATION'));

  const handleRequestSubmit = async (event) => {
    event.preventDefault();
    setFormError('');
    setSubmitting(true);

    try {
      const res = await createTransferRequest({
        listingId: listing._id,
        requestedQuantity: Number(quantity),
        notes: notes.trim(),
      });
      setToast({
        visible: true,
        title: t('listingDetail.requestSubmittedTitle'),
        message: t('listingDetail.requestSubmittedMsg'),
      });
      setTimeout(() => {
        navigate(`/transfers/${res.data.transfer._id}`);
      }, 900);
    } catch (err) {
      setFormError(err.message || t('listingDetail.submitError'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <Button
        variant="ghost"
        size="sm"
        onClick={() => navigate('/marketplace')}
        leftIcon={<ArrowLeft className="h-4 w-4" />}
      >
        {t('listingDetail.backToMarketplace')}
      </Button>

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
        <Card className="lg:col-span-7">
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Badge variant={listing.listingType === 'DONATION' ? 'low' : 'medium'}>
                {listing.listingType}
              </Badge>
              <Badge variant="mint">{listing.status}</Badge>
            </div>
            <CardTitle className="mt-2">{listing.product?.name}</CardTitle>
            <CardDescription>
              {listing.category} · SKU: {listing.product?.sku} · {listing.batch?.batchNumber}
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-3 text-sm">
            <div className="flex justify-between">
              <span className="text-sw-muted">{t('listingDetail.availableQty')}</span>
              <span className="font-bold text-sw-forest">
                {listing.availableQuantity} {listing.product?.unit}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-sw-muted">{t('listingDetail.pricePerUnit')}</span>
              <span className="font-semibold">
                {listing.listingType === 'DONATION'
                  ? t('listingDetail.freeDonation')
                  : formatINR(listing.pricePerUnit)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="inline-flex items-center gap-1.5 text-sw-muted">
                <Calendar className="h-4 w-4" /> {t('listingDetail.batchExpiry')}
              </span>
              <span className="font-medium">
                {new Date(listing.batchExpiryDate).toLocaleDateString()}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-sw-muted">{t('listingDetail.listingCloses')}</span>
              <span>{new Date(listing.closingDate).toLocaleDateString()}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-sw-muted">{t('listingDetail.sellerOrg')}</span>
              <span className="font-medium">{listing.seller?.organizationName}</span>
            </div>
            {(listing.location?.city || listing.location?.state) && (
              <div className="flex justify-between">
                <span className="inline-flex items-center gap-1.5 text-sw-muted">
                  <MapPin className="h-4 w-4" /> {t('listingDetail.location')}
                </span>
                <span>
                  {[listing.location.city, listing.location.state]
                    .filter(Boolean)
                    .join(', ')}
                </span>
              </div>
            )}
            <div className="rounded-xl bg-sw-bg p-3.5 text-xs sm:text-sm">
              <p className="font-semibold text-sw-charcoal">{t('listingDetail.pickupInfo')}</p>
              <p className="mt-1 text-sw-muted">{listing.pickupInfo}</p>
            </div>
            {listing.description && (
              <p className="text-xs sm:text-sm text-sw-muted">{listing.description}</p>
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-5">
          <CardHeader>
            <CardTitle>{t('listingDetail.requestTitle')}</CardTitle>
            <CardDescription>{t('listingDetail.requestDesc')}</CardDescription>
          </CardHeader>
          <CardContent>
            {canRequest ? (
              <form onSubmit={handleRequestSubmit} className="space-y-4">
                {formError && (
                  <div
                    role="alert"
                    className="flex items-start gap-2 rounded-xl border border-sw-danger/30 bg-sw-danger/10 p-3 text-sm text-sw-danger"
                  >
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>{formError}</span>
                  </div>
                )}

                <Input
                  label={t('listingDetail.requestedQtyLabel', {
                    max: listing.availableQuantity,
                    unit: listing.product?.unit,
                  })}
                  type="number"
                  min="1"
                  max={listing.availableQuantity}
                  step="1"
                  value={quantity}
                  onChange={(e) => setQuantity(e.target.value)}
                  required
                />

                <Input
                  label={t('listingDetail.notesLabel')}
                  placeholder={t('listingDetail.notesPlaceholder')}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                />

                <Button
                  type="submit"
                  variant="primary"
                  fullWidth
                  loading={submitting}
                  leftIcon={<Send className="h-4 w-4" />}
                >
                  {t('listingDetail.submitRequestBtn')}
                </Button>
              </form>
            ) : (
              <div className="rounded-xl bg-sw-mint/60 p-4 text-sm text-sw-forest">
                {isOwner
                  ? t('listingDetail.ownerNotice')
                  : listing.listingType === 'DONATION'
                    ? t('listingDetail.donationRoleNotice')
                    : t('listingDetail.saleRoleNotice')}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

export default ListingDetailPage;
