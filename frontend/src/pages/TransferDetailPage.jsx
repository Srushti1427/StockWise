import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, CheckCircle2, XCircle } from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  ConfirmDialog,
  ErrorState,
  Loading,
  Toast,
} from '../components/ui';
import { getFriendlyErrorMessage } from '../utils/friendlyError';
import { useAuth } from '../hooks/useAuth';
import {
  approveTransfer,
  cancelTransfer,
  confirmTransferHandover,
  fetchTransferById,
  rejectTransfer,
} from '../services/marketplaceService';
import { formatINR } from '../utils/currency';

/**
 * Transfer detail & dual-confirmation handover tracking page.
 */
function TransferDetailPage() {
  const { t } = useTranslation();
  const { id } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();

  const [state, setState] = useState({ loading: true, error: '', transfer: null });
  const [busy, setBusy] = useState(false);
  const [pendingAction, setPendingAction] = useState(null);
  const [toast, setToast] = useState({ visible: false, variant: 'success', title: '', message: '' });

  const loadTransfer = useCallback(async () => {
    setState((p) => ({ ...p, loading: true, error: '' }));
    try {
      const res = await fetchTransferById(id);
      setState({ loading: false, error: '', transfer: res.data.transfer });
    } catch (err) {
      setState({
        loading: false,
        error: err.message || t('transferDetail.loadError'),
        transfer: null,
      });
    }
  }, [id, t]);

  useEffect(() => {
    loadTransfer();
  }, [loadTransfer]);

  const runAction = async (fn, successTitle) => {
    setBusy(true);
    try {
      const res = await fn();
      setToast({
        visible: true,
        variant: 'success',
        title: successTitle,
        message: res.message || '',
      });
      loadTransfer();
    } catch (err) {
      setToast({
        visible: true,
        variant: 'danger',
        title: t('transferDetail.actionFailedTitle'),
        message: getFriendlyErrorMessage(err, t, 'transferDetail.actionFailedMsg'),
      });
    } finally {
      setBusy(false);
      setPendingAction(null);
    }
  };

  if (state.loading) return <Loading fullScreen label={t('transferDetail.loading')} />;
  if (state.error) return <ErrorState description={state.error} onRetry={loadTransfer} />;

  const { transfer } = state;
  const isSeller = String(transfer.seller?._id || transfer.seller) === String(user?._id);
  const isRequester =
    String(transfer.requester?._id || transfer.requester) === String(user?._id);

  const alreadyConfirmed = isSeller
    ? transfer.sellerConfirmedHandover
    : transfer.receiverConfirmedHandover;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <Button
        variant="ghost"
        size="sm"
        onClick={() => navigate('/transfers')}
        leftIcon={<ArrowLeft className="h-4 w-4" />}
      >
        {t('transferDetail.backToTransfers')}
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

      <Card>
        <CardHeader className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle>{transfer.product?.name}</CardTitle>
            <CardDescription>
              {transfer.product?.sku ? `${transfer.product.sku} · ` : ''}
              {t('transferDetail.transferSubtitle', {
                batch: transfer.batch?.batchNumber,
                type: transfer.listingType,
              })}
            </CardDescription>
          </div>
          <Badge variant={transfer.status === 'COMPLETED' ? 'low' : 'medium'}>
            {transfer.status}
          </Badge>
        </CardHeader>

        <CardContent className="space-y-4 text-sm">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="rounded-xl bg-sw-bg p-3.5">
              <p className="text-xs text-sw-muted">{t('transferDetail.sellerOrg')}</p>
              <p className="font-semibold text-sw-charcoal">
                {transfer.seller?.organizationName}
              </p>
            </div>
            <div className="rounded-xl bg-sw-bg p-3.5">
              <p className="text-xs text-sw-muted">{t('transferDetail.receivingOrg')}</p>
              <p className="font-semibold text-sw-charcoal">
                {transfer.requester?.organizationName}
              </p>
            </div>
          </div>

          <div className="space-y-2 border-t border-sw-border pt-3">
            <div className="flex justify-between">
              <span className="text-sw-muted">{t('transferDetail.requestedQty')}</span>
              <span className="font-bold text-sw-forest">
                {transfer.requestedQuantity} {transfer.product?.unit}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-sw-muted">{t('transferDetail.totalValue')}</span>
              <span className="font-semibold">
                {transfer.listingType === 'DONATION'
                  ? t('transferDetail.freeDonation')
                  : formatINR(transfer.totalAmount)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-sw-muted">{t('transferDetail.handoverStatus')}</span>
              <span>{transfer.handoverStatus?.replace(/_/g, ' ')}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-sw-muted">{t('transferDetail.sellerConfirmed')}</span>
              <span>
                {transfer.sellerConfirmedHandover ? t('common.yes') : t('common.pending')}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-sw-muted">{t('transferDetail.receiverConfirmed')}</span>
              <span>
                {transfer.receiverConfirmedHandover ? t('common.yes') : t('common.pending')}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap justify-end gap-2.5 border-t border-sw-border pt-4">
            {isSeller && transfer.status === 'PENDING' && (
              <>
                <Button
                  variant="danger"
                  loading={busy}
                  leftIcon={<XCircle className="h-4 w-4" />}
                  onClick={() =>
                    setPendingAction({
                      title: t('transferDetail.rejectConfirmTitle'),
                      message: t('transferDetail.rejectConfirmMsg', {
                        org: transfer.requester?.organizationName || '',
                      }),
                      confirmLabel: t('transferDetail.rejectBtn'),
                      variant: 'danger',
                      fn: () => rejectTransfer(transfer._id),
                      successTitle: t('transferDetail.rejectedTitle'),
                    })
                  }
                >
                  {t('transferDetail.rejectBtn')}
                </Button>
                <Button
                  variant="primary"
                  loading={busy}
                  leftIcon={<CheckCircle2 className="h-4 w-4" />}
                  onClick={() =>
                    setPendingAction({
                      title: t('transferDetail.approveConfirmTitle'),
                      message: t('transferDetail.approveConfirmMsg', {
                        qty: transfer.requestedQuantity,
                        unit: transfer.product?.unit || '',
                        name: transfer.product?.name || '',
                        org: transfer.requester?.organizationName || '',
                      }),
                      confirmLabel: t('transferDetail.approveBtn'),
                      variant: 'primary',
                      fn: () => approveTransfer(transfer._id),
                      successTitle: t('transferDetail.approvedTitle'),
                    })
                  }
                >
                  {t('transferDetail.approveBtn')}
                </Button>
              </>
            )}

            {isRequester &&
              (transfer.status === 'PENDING' || transfer.status === 'APPROVED') && (
                <Button
                  variant="outline"
                  loading={busy}
                  onClick={() =>
                    setPendingAction({
                      title: t('transferDetail.cancelConfirmTitle'),
                      message: t('transferDetail.cancelConfirmMsg', {
                        qty: transfer.requestedQuantity,
                        unit: transfer.product?.unit || '',
                        name: transfer.product?.name || '',
                      }),
                      confirmLabel: t('transferDetail.cancelBtn'),
                      variant: 'danger',
                      fn: () => cancelTransfer(transfer._id),
                      successTitle: t('transferDetail.cancelledTitle'),
                    })
                  }
                >
                  {t('transferDetail.cancelBtn')}
                </Button>
              )}

            {transfer.status === 'APPROVED' && !alreadyConfirmed && (
              <Button
                variant="primary"
                loading={busy}
                leftIcon={<CheckCircle2 className="h-4 w-4" />}
                onClick={() =>
                  setPendingAction({
                    title: t('transferDetail.handoverConfirmTitle'),
                    message: t('transferDetail.handoverConfirmMsg', {
                      qty: transfer.requestedQuantity,
                      unit: transfer.product?.unit || '',
                      name: transfer.product?.name || '',
                    }),
                    confirmLabel: t('transferDetail.confirmHandoverBtn'),
                    variant: 'primary',
                    fn: () => confirmTransferHandover(transfer._id),
                    successTitle: t('transferDetail.handoverTitle'),
                  })
                }
              >
                {t('transferDetail.confirmHandoverBtn')}
              </Button>
            )}
          </div>
        </CardContent>
      </Card>

      <ConfirmDialog
        isOpen={Boolean(pendingAction)}
        onClose={() => setPendingAction(null)}
        onConfirm={() =>
          pendingAction && runAction(pendingAction.fn, pendingAction.successTitle)
        }
        title={pendingAction?.title || ''}
        message={pendingAction?.message || ''}
        confirmLabel={pendingAction?.confirmLabel}
        variant={pendingAction?.variant || 'primary'}
        loading={busy}
      />
    </div>
  );
}

export default TransferDetailPage;
