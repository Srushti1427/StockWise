import { useCallback, useEffect, useState } from 'react';
import { FileText, ReceiptIndianRupee, Search, ShieldCheck } from 'lucide-react';
import {
  Badge,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  EmptyState,
  ErrorState,
  Input,
  Pagination,
  Select,
  StatCard,
  StatCardSkeleton,
  Table,
  TableSkeleton,
} from '../../components/ui';
import { fetchAdminSalesBilling } from '../../services/adminService';
import { formatINR } from '../../utils/currency';

function AdminSalesBillingPage() {
  const [period, setPeriod] = useState('30d');
  const [paymentMethod, setPaymentMethod] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadSalesBilling = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const response = await fetchAdminSalesBilling({
        period,
        paymentMethod: paymentMethod || undefined,
        search: search.trim() || undefined,
        page,
        limit: 12,
      });
      setData(response.data);
    } catch (err) {
      setError(err.message || 'Unable to load sales and billing records.');
    } finally {
      setLoading(false);
    }
  }, [period, paymentMethod, search, page]);

  useEffect(() => {
    loadSalesBilling();
  }, [loadSalesBilling]);

  const summary = data?.summary || {};
  const invoices = data?.invoices || [];
  const pagination = data?.pagination || { page: 1, totalPages: 1, total: 0 };

  const invoiceColumns = [
    {
      key: 'invoiceNumber',
      label: 'Invoice #',
      render: (row) => (
        <div>
          <p className="font-semibold text-sw-charcoal">{row.invoiceNumber}</p>
          <p className="text-xs text-sw-muted">
            {new Date(row.createdAt).toLocaleString('en-IN')}
          </p>
        </div>
      ),
    },
    {
      key: 'business',
      label: 'Business',
      render: (row) => (
        <span className="text-sm font-medium text-sw-charcoal">
          {row.owner?.organizationName || 'Unknown'}
        </span>
      ),
    },
    {
      key: 'customer',
      label: 'Customer',
      render: (row) => (
        <div className="text-xs">
          <p className="font-medium text-sw-charcoal">
            {row.customerName || 'Walk-in Customer'}
          </p>
          {row.customerPhone && <p className="text-sw-muted">{row.customerPhone}</p>}
        </div>
      ),
    },
    {
      key: 'paymentMethod',
      label: 'Payment',
      render: (row) => <Badge variant="info">{row.paymentMethod}</Badge>,
    },
    {
      key: 'totalAmount',
      label: 'Amount (INR)',
      render: (row) => (
        <span className="font-bold text-sw-forest">{formatINR(row.totalAmount)}</span>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2 rounded-xl border border-sw-border bg-white px-4 py-2.5 text-xs text-sw-muted">
        <ShieldCheck className="h-4 w-4 text-sw-forest shrink-0" />
        <span>
          Read-only financial monitoring: Completed sales and invoices cannot be altered or deleted.
        </span>
      </div>

      {loading && !data ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <StatCardSkeleton />
          <StatCardSkeleton />
          <StatCardSkeleton />
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <StatCard
            title="Total Sales Revenue"
            value={formatINR(summary.totalSalesRevenue ?? 0)}
            subtitle={`${summary.totalSalesCount ?? 0} sales transactions`}
            icon={ReceiptIndianRupee}
            tone="forest"
          />
          <StatCard
            title="Total Invoice Value"
            value={formatINR(summary.totalInvoiceRevenue ?? 0)}
            subtitle={`${summary.totalInvoiceCount ?? 0} POS invoices`}
            icon={FileText}
            tone="sage"
          />
          <StatCard
            title="Units Sold"
            value={summary.totalUnitsSold ?? 0}
            subtitle="Across selected period"
            icon={ReceiptIndianRupee}
            tone="forest"
          />
        </div>
      )}

      {error && <ErrorState title="Error" description={error} onRetry={loadSalesBilling} />}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Payment Method Breakdown</CardTitle>
          </CardHeader>
          <CardContent>
            {data?.paymentMethods?.length ? (
              <div className="space-y-2">
                {data.paymentMethods.map((pm) => (
                  <div
                    key={pm.method}
                    className="flex items-center justify-between rounded-xl border border-sw-border px-4 py-2.5 text-sm"
                  >
                    <div>
                      <p className="font-semibold text-sw-charcoal">{pm.method}</p>
                      <p className="text-xs text-sw-muted">{pm.count} invoices</p>
                    </div>
                    <span className="font-bold text-sw-forest">{formatINR(pm.amount)}</span>
                  </div>
                ))}
              </div>
            ) : (
              <EmptyState title="No payment data" description="No invoices in this period." />
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Business-Wise Revenue</CardTitle>
          </CardHeader>
          <CardContent>
            {data?.revenueByBusiness?.length ? (
              <div className="space-y-2">
                {data.revenueByBusiness.map((biz, idx) => (
                  <div
                    key={biz.businessId || idx}
                    className="flex items-center justify-between rounded-xl border border-sw-border px-4 py-2.5 text-sm"
                  >
                    <div>
                      <p className="font-semibold text-sw-charcoal">
                        {biz.organizationName}
                      </p>
                      <p className="text-xs text-sw-muted">{biz.transactions} sales</p>
                    </div>
                    <span className="font-bold text-sw-forest">{formatINR(biz.revenue)}</span>
                  </div>
                ))}
              </div>
            ) : (
              <EmptyState title="No business revenue" description="No sales in this period." />
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <CardTitle>POS Invoices (Read-Only)</CardTitle>
          <div className="flex flex-wrap items-center gap-2">
            <Input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Invoice # or customer..."
              leftIcon={<Search className="h-4 w-4" />}
              className="w-full sm:w-52"
            />
            <Select
              value={period}
              onChange={(e) => {
                setPeriod(e.target.value);
                setPage(1);
              }}
              className="w-full sm:w-36"
            >
              <option value="daily">Daily</option>
              <option value="weekly">Weekly</option>
              <option value="30d">Monthly</option>
              <option value="yearly">Yearly</option>
            </Select>
            <Select
              value={paymentMethod}
              onChange={(e) => {
                setPaymentMethod(e.target.value);
                setPage(1);
              }}
              className="w-full sm:w-36"
            >
              <option value="">All Methods</option>
              <option value="CASH">Cash</option>
              <option value="UPI">UPI</option>
              <option value="CARD">Card</option>
              <option value="OTHER">Other</option>
            </Select>
          </div>
        </CardHeader>

        <CardContent>
          {loading ? (
            <TableSkeleton rows={6} cols={5} />
          ) : invoices.length === 0 ? (
            <EmptyState title="No invoices found" description="Try another filter." />
          ) : (
            <>
              <Table columns={invoiceColumns} data={invoices} keyField="_id" />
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
    </div>
  );
}

export default AdminSalesBillingPage;

