import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  Boxes,
  Building2,
  CheckCircle2,
  Clock,
  FileText,
  HeartHandshake,
  Package,
  ReceiptIndianRupee,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  Store,
  Users,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  EmptyState,
  ErrorState,
  StatCard,
  StatCardSkeleton,
} from '../../components/ui';
import { fetchAdminDashboard } from '../../services/adminService';
import { formatINR } from '../../utils/currency';

const CHART_COLORS = ['#174A35', '#8DBB55', '#F3A447', '#DC5555', '#205A3B', '#A5C86A'];

function ChartEmpty({ message = 'No records available yet.' }) {
  return (
    <div className="flex h-60 items-center justify-center rounded-xl border border-dashed border-sw-border bg-sw-bg/50 px-4 text-center text-sm text-sw-muted">
      {message}
    </div>
  );
}

function AdminDashboardPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const response = await fetchAdminDashboard();
      setData(response.data);
    } catch (err) {
      setError(err.message || 'Unable to load admin dashboard analytics.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
          {Array.from({ length: 10 }).map((_, idx) => (
            <StatCardSkeleton key={idx} />
          ))}
        </div>
      </div>
    );
  }

  if (error) {
    return <ErrorState title="Dashboard unavailable" description={error} onRetry={loadDashboard} />;
  }

  const overview = data?.overview || {};
  const charts = data?.charts || {};

  const overviewCards = [
    {
      title: 'Registered Users',
      value: overview.totalRegisteredUsers ?? 0,
      icon: Users,
      accent: 'forest',
      subtitle: 'All active & inactive accounts',
    },
    {
      title: 'Business Managers',
      value: overview.totalBusinessManagers ?? 0,
      icon: Store,
      accent: 'sage',
      subtitle: 'Retail & seller shops',
    },
    {
      title: 'Receiving Businesses',
      value: overview.totalReceivingBusinesses ?? 0,
      icon: Building2,
      accent: 'sage',
      subtitle: 'Partner surplus buyers',
    },
    {
      title: 'Recovery Organizations',
      value: overview.totalRecoveryOrganizations ?? 0,
      icon: HeartHandshake,
      accent: 'forest',
      subtitle: 'Donation & food recovery',
    },
    {
      title: 'Registered Products',
      value: overview.totalRegisteredProducts ?? 0,
      icon: Package,
      accent: 'forest',
      subtitle: 'Across all businesses',
    },
    {
      title: 'Inventory Batches',
      value: overview.totalInventoryBatches ?? 0,
      icon: Boxes,
      accent: 'sage',
      subtitle: 'Tracked batch records',
    },
    {
      title: 'Sales Transactions',
      value: overview.totalSalesTransactions ?? 0,
      icon: ReceiptIndianRupee,
      accent: 'forest',
      subtitle: 'Completed sales',
    },
    {
      title: 'Total Revenue',
      value: formatINR(overview.totalRevenue ?? 0),
      icon: ReceiptIndianRupee,
      accent: 'forest',
      subtitle: 'Platform-wide sales value',
    },
    {
      title: 'Total Stock Transfers',
      value: overview.totalStockTransfers ?? 0,
      icon: ArrowLeftRight,
      accent: 'sage',
      subtitle: 'All transfer requests',
    },
    {
      title: 'Pending Transfers',
      value: overview.pendingTransferRequests ?? 0,
      icon: Clock,
      accent: 'orange',
      subtitle: 'Awaiting approval',
    },
    {
      title: 'Completed Transfers',
      value: overview.completedTransfers ?? 0,
      icon: CheckCircle2,
      accent: 'forest',
      subtitle: 'Successfully handed over',
    },
    {
      title: 'Total Invoices',
      value: overview.totalInvoices ?? 0,
      icon: FileText,
      accent: 'sage',
      subtitle: 'POS & billing invoices',
    },
    {
      title: 'Nearing Expiry',
      value: overview.productsNearingExpiry ?? 0,
      icon: AlertTriangle,
      accent: 'orange',
      subtitle: 'Within 7 days',
    },
    {
      title: 'High-Risk Inventory',
      value: overview.highRiskInventory ?? 0,
      icon: ShieldAlert,
      accent: 'red',
      subtitle: 'Expired or critical batches',
    },
    {
      title: 'Surplus Listings',
      value: overview.totalSurplusProducts ?? 0,
      icon: Sparkles,
      accent: 'sage',
      subtitle: 'Active marketplace listings',
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-sw-charcoal">Platform Overview</h2>
          <p className="text-sm text-sw-muted">
            Live metrics aggregated directly from StockWise database records.
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={loadDashboard}
          leftIcon={<RefreshCw className="h-4 w-4" />}
        >
          Refresh
        </Button>
      </div>

      {/* 15 Platform Overview Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        {overviewCards.map((card) => (
          <StatCard
            key={card.title}
            title={card.title}
            value={card.value}
            subtitle={card.subtitle}
            icon={card.icon}
            tone={card.accent}
          />
        ))}
      </div>

      {/* Growth & Sales Charts */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>User & Business Registration Growth</CardTitle>
            <CardDescription>Daily registrations over the last 30 days</CardDescription>
          </CardHeader>
          <CardContent>
            {charts.userGrowth?.length ? (
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={charts.userGrowth}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E3EBE5" />
                    <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#718078' }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#718078' }} />
                    <Tooltip />
                    <Legend />
                    <Line
                      type="monotone"
                      dataKey="users"
                      name="Total Users"
                      stroke="#174A35"
                      strokeWidth={2.5}
                      dot={{ r: 3 }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <ChartEmpty message="No user registrations recorded in the last 30 days." />
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Business Registrations Over Time</CardTitle>
            <CardDescription>New business & organization accounts</CardDescription>
          </CardHeader>
          <CardContent>
            {charts.businessGrowth?.length ? (
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={charts.businessGrowth}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E3EBE5" />
                    <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#718078' }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#718078' }} />
                    <Tooltip />
                    <Bar
                      dataKey="businesses"
                      name="Businesses"
                      fill="#8DBB55"
                      radius={[6, 6, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <ChartEmpty message="No business registrations recorded in the last 30 days." />
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Sales & Revenue Trends</CardTitle>
            <CardDescription>Platform revenue in INR over the last 30 days</CardDescription>
          </CardHeader>
          <CardContent>
            {charts.salesRevenueTrend?.length ? (
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={charts.salesRevenueTrend}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E3EBE5" />
                    <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#718078' }} />
                    <YAxis tick={{ fontSize: 11, fill: '#718078' }} />
                    <Tooltip
                      formatter={(val, name) =>
                        name === 'Revenue' ? formatINR(val) : val
                      }
                    />
                    <Legend />
                    <Area
                      type="monotone"
                      dataKey="revenue"
                      name="Revenue"
                      stroke="#174A35"
                      fill="#EAF4E7"
                      strokeWidth={2}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <ChartEmpty message="No sales transactions recorded in the last 30 days." />
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Inventory Distribution by Category</CardTitle>
            <CardDescription>Registered products grouped by category</CardDescription>
          </CardHeader>
          <CardContent>
            {charts.inventoryByCategory?.length ? (
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={charts.inventoryByCategory} layout="vertical">
                    <CartesianGrid strokeDasharray="3 3" stroke="#E3EBE5" />
                    <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: '#718078' }} />
                    <YAxis
                      type="category"
                      dataKey="category"
                      width={110}
                      tick={{ fontSize: 11, fill: '#25352D' }}
                    />
                    <Tooltip />
                    <Bar dataKey="count" name="Products" fill="#205A3B" radius={[0, 6, 6, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <ChartEmpty message="No products registered yet." />
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Stock Transfer Activity</CardTitle>
            <CardDescription>Transfer requests created over the last 30 days</CardDescription>
          </CardHeader>
          <CardContent>
            {charts.transferActivity?.length ? (
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={charts.transferActivity}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E3EBE5" />
                    <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#718078' }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#718078' }} />
                    <Tooltip />
                    <Bar dataKey="requests" name="Requests" fill="#F3A447" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <ChartEmpty message="No stock transfer activity recorded in the last 30 days." />
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Transfer Status & Expiry Risk</CardTitle>
            <CardDescription>Current batch expiry health & transfer breakdown</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="h-56">
                <p className="mb-1 text-center text-xs font-semibold text-sw-muted">
                  Expiry Risk Distribution
                </p>
                {charts.expiryRiskDistribution?.some((d) => d.count > 0) ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={charts.expiryRiskDistribution}
                        dataKey="count"
                        nameKey="status"
                        cx="50%"
                        cy="50%"
                        innerRadius={38}
                        outerRadius={62}
                      >
                        {charts.expiryRiskDistribution.map((entry, idx) => (
                          <Cell
                            key={entry.status}
                            fill={['#568B49', '#F3A447', '#DC5555'][idx % 3]}
                          />
                        ))}
                      </Pie>
                      <Tooltip />
                      <Legend wrapperStyle={{ fontSize: '11px' }} />
                    </PieChart>
                  </ResponsiveContainer>
                ) : (
                  <ChartEmpty message="No active batches." />
                )}
              </div>

              <div className="h-56">
                <p className="mb-1 text-center text-xs font-semibold text-sw-muted">
                  Transfer Status Distribution
                </p>
                {charts.transferStatusDistribution?.some((d) => d.count > 0) ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={charts.transferStatusDistribution}
                        dataKey="count"
                        nameKey="status"
                        cx="50%"
                        cy="50%"
                        innerRadius={38}
                        outerRadius={62}
                      >
                        {charts.transferStatusDistribution.map((entry, idx) => (
                          <Cell
                            key={entry.status}
                            fill={CHART_COLORS[idx % CHART_COLORS.length]}
                          />
                        ))}
                      </Pie>
                      <Tooltip />
                      <Legend wrapperStyle={{ fontSize: '11px' }} />
                    </PieChart>
                  </ResponsiveContainer>
                ) : (
                  <ChartEmpty message="No transfer requests." />
                )}
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Top Active Businesses & Most Transferred Categories */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Most Active Businesses</CardTitle>
            <CardDescription>Ranked by completed sales & revenue</CardDescription>
          </CardHeader>
          <CardContent>
            {charts.mostActiveBusinesses?.length ? (
              <div className="space-y-3">
                {charts.mostActiveBusinesses.map((biz, index) => (
                  <div
                    key={biz.businessId || index}
                    className="flex items-center justify-between rounded-xl border border-sw-border bg-sw-bg/40 px-4 py-3"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-sw-charcoal">
                        {index + 1}. {biz.organizationName}
                      </p>
                      <p className="text-xs text-sw-muted">
                        {biz.salesCount} completed sales
                      </p>
                    </div>
                    <span className="shrink-0 text-sm font-bold text-sw-forest">
                      {formatINR(biz.revenue)}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <EmptyState
                title="No sales activity yet"
                description="Active businesses will appear once sales are recorded."
              />
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Most Transferred Product Categories</CardTitle>
            <CardDescription>Categories with highest redistribution volume</CardDescription>
          </CardHeader>
          <CardContent>
            {charts.mostTransferredCategories?.length ? (
              <div className="space-y-3">
                {charts.mostTransferredCategories.map((cat, index) => (
                  <div
                    key={cat.category || index}
                    className="flex items-center justify-between rounded-xl border border-sw-border bg-sw-bg/40 px-4 py-3"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-sw-charcoal">
                        {index + 1}. {cat.category}
                      </p>
                      <p className="text-xs text-sw-muted">
                        {cat.transfers} transfer requests
                      </p>
                    </div>
                    <span className="shrink-0 text-sm font-bold text-sw-forest">
                      {cat.units} units
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <EmptyState
                title="No transfers yet"
                description="Category transfer stats will appear once surplus transfers are requested."
              />
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

export default AdminDashboardPage;

