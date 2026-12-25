import { useCallback, useEffect, useState } from 'react';
import { ArrowLeftRight, Ban } from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  EmptyState,
  ErrorState,
  Input,
  Modal,
  Pagination,
  Select,
  Table,
  TableSkeleton,
} from '../../components/ui';
import {
  fetchAdminTransfers,
  interveneAdminTransfer,
} from '../../services/adminService';

function AdminTransfersPage() {
  const [status, setStatus] = useState('');
  const [category, setCategory] = useState('');
  const [page, setPage] = useState(1);

  const [items, setItems] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');

  const [interveneTarget, setInterveneTarget] = useState(null);
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadTransfers = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const response = await fetchAdminTransfers({
        status: status || undefined,
        category: category || undefined,
        page,
        limit: 12,
      });
      setItems(response.data?.items || []);
      setPagination(response.data?.pagination || { page: 1, totalPages: 1, total: 0 });
    } catch (err) {
      setError(err.message || 'Unable to load stock transfers.');
    } finally {
      setLoading(false);
    }
  }, [status, category, page]);

  useEffect(() => {
    loadTransfers();
  }, [loadTransfers]);

  const handleIntervene = async (event) => {
    event.preventDefault();
    if (!interveneTarget || !reason.trim()) return;
    setSubmitting(true);
    try {
      await interveneAdminTransfer(interveneTarget._id, {
        action: 'CANCEL',
        reason: reason.trim(),
      });
      setToast('Transfer cancelled and logged in audit trail.');
      setInterveneTarget(null);
      setReason('');
      loadTransfers();
    } catch (err) {
      setError(err.message || 'Unable to cancel transfer.');
    } finally {
      setSubmitting(false);
    }
  };

  const columns = [
    {
      key: 'product',
      label: 'Product & Quantity',
      render: (row) => (
        <div>
          <p className="font-semibold text-sw-charcoal">
            {row.product?.name || 'Product'}
          </p>
          <p className="text-xs text-sw-muted">
            {row.requestedQuantity} units · {row.product?.category || 'General'}
          </p>
        </div>
      ),
    },
    {
      key: 'parties',
      label: 'Sender → Receiver',
      render: (row) => (
        <div className="text-xs">
          <p className="font-medium text-sw-charcoal">
            From: {row.seller?.organizationName || 'Seller'}
          </p>
          <p className="text-sw-muted">
            To: {row.requester?.organizationName || 'Receiver'}
          </p>
        </div>
      ),
    },
    {
      key: 'status',
      label: 'Status',
      render: (row) => {
        const variant =
          row.status === 'COMPLETED'
            ? 'success'
            : row.status === 'PENDING'
              ? 'warning'
              : row.status === 'APPROVED'
                ? 'info'
                : 'danger';
        return <Badge variant={variant}>{row.status}</Badge>;
      },
    },
    {
      key: 'createdAt',
      label: 'Requested On',
      render: (row) => (
        <span className="text-xs text-sw-muted">
          {new Date(row.createdAt).toLocaleDateString('en-IN')}
        </span>
      ),
    },
    {
      key: 'actions',
      label: 'Intervention',
      render: (row) =>
        ['PENDING', 'APPROVED'].includes(row.status) ? (
          <button
            type="button"
            onClick={() => {
              setInterveneTarget(row);
              setReason('');
            }}
            className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1 text-xs font-medium text-red-700 hover:bg-red-100"
          >
            <Ban className="h-3.5 w-3.5" />
            Cancel
          </button>
        ) : (
          <span className="text-xs text-sw-muted">—</span>
        ),
    },
  ];

  return (
    <div className="space-y-6">
      {toast && (
        <div className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-800">
          <span>{toast}</span>
          <button type="button" onClick={() => setToast('')} className="text-xs underline">
            Dismiss
          </button>
        </div>
      )}

      {error && <ErrorState title="Transfer Error" description={error} onRetry={loadTransfers} />}

      <Card>
        <CardHeader className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <CardTitle className="flex items-center gap-2">
            <ArrowLeftRight className="h-5 w-5 text-sw-forest" />
            Stock Transfers Across Platform
          </CardTitle>
          <div className="flex flex-wrap items-center gap-2">
            <Input
              value={category}
              onChange={(e) => {
                setCategory(e.target.value);
                setPage(1);
              }}
              placeholder="Filter category..."
              className="w-full sm:w-44"
            />
            <Select
              value={status}
              onChange={(e) => {
                setStatus(e.target.value);
                setPage(1);
              }}
              className="w-full sm:w-44"
            >
              <option value="">All Statuses</option>
              <option value="PENDING">Pending</option>
              <option value="APPROVED">Approved</option>
              <option value="COMPLETED">Completed</option>
              <option value="REJECTED">Rejected</option>
              <option value="CANCELLED">Cancelled</option>
            </Select>
          </div>
        </CardHeader>

        <CardContent>
          {loading ? (
            <TableSkeleton rows={6} cols={5} />
          ) : items.length === 0 ? (
            <EmptyState
              title="No transfer requests found"
              description="Stock transfer requests between businesses will appear here."
            />
          ) : (
            <>
              <Table columns={columns} data={items} keyField="_id" />
              <div className="mt-4">
                <Pagination
                  currentPage={pagination.page}
                  totalPages={pagination.totalPages}
                  totalItems={pagination.total}
                  onPageChange={setPage}
                />
              </div>
            </>
          )}
        </CardContent>
      </Card>

      <Modal
        isOpen={Boolean(interveneTarget)}
        onClose={() => setInterveneTarget(null)}
        title="Cancel Transfer Request (Admin Intervention)"
      >
        <form onSubmit={handleIntervene} className="space-y-4">
          <p className="text-sm text-sw-muted">
            Cancelling this transfer will release any reserved batch stock and record an immutable audit log entry.
          </p>
          <Input
            label="Reason for cancellation"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="e.g., Duplicate request or compliance review"
            required
          />
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setInterveneTarget(null)}
            >
              Close
            </Button>
            <Button type="submit" variant="danger" loading={submitting}>
              Confirm Cancellation
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export default AdminTransfersPage;

