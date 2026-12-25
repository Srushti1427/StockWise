import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Boxes, Eye, Package, Search } from 'lucide-react';
import {
  Badge,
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
  fetchAdminInventory,
  fetchAdminProductDetail,
} from '../../services/adminService';
import { formatINR } from '../../utils/currency';

function statusBadge(status) {
  if (status === 'SAFE') return <Badge variant="success">Safe</Badge>;
  if (status === 'NEARING_EXPIRY') return <Badge variant="warning">Nearing Expiry</Badge>;
  return <Badge variant="danger">Critical / Expired</Badge>;
}

function AdminInventoryPage({ productsView = false }) {
  const [searchParams] = useSearchParams();
  const [search, setSearch] = useState(searchParams.get('search') || '');
  const [category, setCategory] = useState('');
  const [expiryStatus, setExpiryStatus] = useState('');
  const [page, setPage] = useState(1);

  const [items, setItems] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [selectedDetail, setSelectedDetail] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);

  const loadInventory = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const response = await fetchAdminInventory({
        search: search.trim() || undefined,
        category: category || undefined,
        expiryStatus: expiryStatus || undefined,
        page,
        limit: 12,
      });
      setItems(response.data?.items || []);
      setPagination(response.data?.pagination || { page: 1, totalPages: 1, total: 0 });
    } catch (err) {
      setError(err.message || 'Unable to load inventory records.');
    } finally {
      setLoading(false);
    }
  }, [search, category, expiryStatus, page]);

  useEffect(() => {
    loadInventory();
  }, [loadInventory]);

  const openProductDetail = async (productId) => {
    setDetailLoading(true);
    try {
      const response = await fetchAdminProductDetail(productId);
      setSelectedDetail(response.data);
    } catch (err) {
      setError(err.message || 'Unable to load product batches.');
    } finally {
      setDetailLoading(false);
    }
  };

  const columns = [
    {
      key: 'name',
      label: 'Product',
      render: (row) => (
        <div>
          <p className="font-semibold text-sw-charcoal">{row.name}</p>
          <p className="text-xs text-sw-muted">
            {row.sku} · {row.category}
          </p>
        </div>
      ),
    },
    {
      key: 'owner',
      label: 'Business Owner',
      render: (row) => (
        <div>
          <p className="text-sm font-medium text-sw-charcoal">
            {row.owner?.organizationName || 'Unknown'}
          </p>
          <p className="text-xs text-sw-muted">{row.owner?.fullName}</p>
        </div>
      ),
    },
    {
      key: 'totalAvailable',
      label: 'Stock',
      render: (row) => (
        <div>
          <p className="font-semibold text-sw-charcoal">
            {row.totalAvailable} {row.unit}
          </p>
          <p className="text-xs text-sw-muted">{row.batchCount} batches</p>
        </div>
      ),
    },
    {
      key: 'valuation',
      label: 'Valuation / Exposure',
      render: (row) => (
        <div>
          <p className="font-semibold text-sw-forest">{formatINR(row.stockValuation)}</p>
          <p className="text-xs text-red-600">
            Exposure: {formatINR(row.financialExposure)}
          </p>
        </div>
      ),
    },
    {
      key: 'expiryStatus',
      label: 'Status',
      render: (row) => statusBadge(row.expiryStatus),
    },
    {
      key: 'actions',
      label: 'Inspect',
      render: (row) => (
        <button
          type="button"
          onClick={() => openProductDetail(row._id)}
          className="inline-flex items-center gap-1 rounded-lg border border-sw-border bg-white px-2.5 py-1 text-xs font-medium text-sw-forest hover:bg-sw-mint"
        >
          <Eye className="h-3.5 w-3.5" />
          Batches
        </button>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      {error && <ErrorState title="Inventory Error" description={error} onRetry={loadInventory} />}

      <Card>
        <CardHeader className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <CardTitle className="flex items-center gap-2">
            {productsView ? (
              <Package className="h-5 w-5 text-sw-forest" />
            ) : (
              <Boxes className="h-5 w-5 text-sw-forest" />
            )}
            {productsView ? 'Global Products Catalog' : 'Global Inventory Monitoring'}
          </CardTitle>
          <div className="flex flex-wrap items-center gap-2">
            <Input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Product, code, business..."
              leftIcon={<Search className="h-4 w-4" />}
              className="w-full sm:w-60"
            />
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
              value={expiryStatus}
              onChange={(e) => {
                setExpiryStatus(e.target.value);
                setPage(1);
              }}
              className="w-full sm:w-44"
            >
              <option value="">All Status</option>
              <option value="SAFE">Safe (Green)</option>
              <option value="NEARING_EXPIRY">Nearing Expiry (Orange)</option>
              <option value="CRITICAL">Critical / Expired (Red)</option>
              <option value="LOW_STOCK">Low Stock</option>
            </Select>
          </div>
        </CardHeader>

        <CardContent>
          {loading ? (
            <TableSkeleton rows={6} cols={6} />
          ) : items.length === 0 ? (
            <EmptyState
              title="No inventory records found"
              description="Try adjusting your search or expiry status filter."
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
        isOpen={Boolean(selectedDetail) || detailLoading}
        onClose={() => setSelectedDetail(null)}
        title={selectedDetail?.product?.name || 'Product Batches'}
        maxWidth="max-w-2xl"
      >
        {detailLoading ? (
          <TableSkeleton rows={3} cols={4} />
        ) : selectedDetail ? (
          <div className="space-y-4">
            <div className="rounded-xl border border-sw-border bg-sw-bg/50 p-3 text-sm">
              <p className="font-semibold text-sw-charcoal">
                {selectedDetail.product?.name} ({selectedDetail.product?.sku})
              </p>
              <p className="text-xs text-sw-muted">
                Business: {selectedDetail.product?.owner?.organizationName} · Category:{' '}
                {selectedDetail.product?.category}
              </p>
            </div>

            {selectedDetail.batches?.length ? (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-sw-border text-sw-muted">
                    <tr>
                      <th className="py-2 pr-3">Batch #</th>
                      <th className="py-2 pr-3">Available</th>
                      <th className="py-2 pr-3">Purchase / Sell</th>
                      <th className="py-2 pr-3">Expiry</th>
                      <th className="py-2">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-sw-border">
                    {selectedDetail.batches.map((b) => (
                      <tr key={b._id}>
                        <td className="py-2 pr-3 font-medium">{b.batchNumber}</td>
                        <td className="py-2 pr-3">
                          {b.currentQuantity} / {b.initialQuantity}
                        </td>
                        <td className="py-2 pr-3">
                          {formatINR(b.purchasePrice)} / {formatINR(b.sellingPrice)}
                        </td>
                        <td className="py-2 pr-3">
                          {new Date(b.expiryDate).toLocaleDateString('en-IN')}
                        </td>
                        <td className="py-2">{b.status}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <EmptyState title="No batches" description="This product has no batches yet." />
            )}
          </div>
        ) : null}
      </Modal>
    </div>
  );
}

export default AdminInventoryPage;

