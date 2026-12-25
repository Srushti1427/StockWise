import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  AlertTriangle,
  ArrowLeftRight,
  BarChart3,
  Boxes,
  IndianRupee,
  Download,
  HeartHandshake,
  PackageCheck,
  Trash2,
} from 'lucide-react';
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from 'recharts';
import { formatINR } from '../utils/currency';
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
  Select,
  StatCard,
  StatCardSkeleton,
  Table,
  TableSkeleton,
} from '../components/ui';
import { useAuth } from '../hooks/useAuth';
import { ROLES } from '../utils/roles';
import { fetchAnalyticsReports } from '../services/analyticsService';
import { downloadCsv } from '../utils/csvExport';

/**
 * Full Analytics & Reporting page driven by live MongoDB records.
 */
function AnalyticsPage() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const isManager = user?.role === ROLES.BUSINESS_MANAGER;

  const [range, setRange] = useState('30d');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [state, setState] = useState({ loading: true, error: '', data: null });

  const loadAnalytics = useCallback(async () => {
    if (range === 'custom' && (!startDate || !endDate)) return;

    setState((p) => ({ ...p, loading: true, error: '' }));
    try {
      const res = await fetchAnalyticsReports({
        range,
        startDate: range === 'custom' ? startDate : undefined,
        endDate: range === 'custom' ? endDate : undefined,
      });
      setState({ loading: false, error: '', data: res.data });
    } catch (err) {
      setState({
        loading: false,
        error: err.message || t('analytics.loadError'),
        data: null,
      });
    }
  }, [range, startDate, endDate, t]);

  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics]);

  const metrics = state.data?.metrics;
  const charts = state.data?.charts;
  const reports = state.data?.reports;
  const completedTransfers = reports?.completedTransfers || [];
  const donationHistory = reports?.donationHistory || [];

  const handleExportTransfersCsv = () => {
    downloadCsv(
      `stockwise-transfers-${range}.csv`,
      [
        { label: 'Completed Date', accessor: (r) => new Date(r.completedAt || r.updatedAt).toISOString() },
        { label: 'Product', accessor: (r) => r.product?.name || '' },
        { label: 'Batch', accessor: (r) => r.batch?.batchNumber || '' },
        { label: 'Type', accessor: (r) => r.listingType },
        { label: 'Quantity', accessor: (r) => r.requestedQuantity },
        { label: 'Total Amount (INR)', accessor: (r) => Number(r.totalAmount || 0).toFixed(2) },
        {
          label: 'Partner',
          accessor: (r) =>
            isManager
              ? r.requester?.organizationName || ''
              : r.seller?.organizationName || '',
        },
      ],
      completedTransfers
    );
  };

  const transferColumns = [
    {
      key: 'completedAt',
      label: t('analytics.colCompleted'),
      render: (row) => new Date(row.completedAt || row.updatedAt).toLocaleDateString(),
    },
    {
      key: 'product',
      label: t('analytics.colProductBatch'),
      render: (row) => (
        <div>
          <p className="font-semibold text-sw-charcoal">{row.product?.name}</p>
          <p className="text-xs text-sw-muted">{row.batch?.batchNumber}</p>
        </div>
      ),
    },
    {
      key: 'listingType',
      label: t('analytics.colType'),
      render: (row) => (
        <Badge variant={row.listingType === 'DONATION' ? 'low' : 'medium'}>
          {row.listingType}
        </Badge>
      ),
    },
    {
      key: 'requestedQuantity',
      label: t('analytics.colQty'),
      render: (row) => `${row.requestedQuantity} ${row.product?.unit || ''}`,
    },
    {
      key: 'totalAmount',
      label: t('analytics.colValue'),
      render: (row) => formatINR(row.totalAmount || 0),
    },
  ];

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              <BarChart3 className="h-5 w-5 text-sw-forest" />
              {t('analytics.title')}
            </CardTitle>
            <CardDescription>{t('analytics.subtitle')}</CardDescription>
          </div>

          <div className="flex flex-wrap items-end gap-2.5">
            <Select
              aria-label={t('analytics.range30d')}
              value={range}
              onChange={(e) => setRange(e.target.value)}
              containerClassName="w-40"
              options={[
                { value: '7d', label: t('analytics.range7d') },
                { value: '30d', label: t('analytics.range30d') },
                { value: '90d', label: t('analytics.range90d') },
                { value: 'custom', label: t('analytics.rangeCustom') },
              ]}
            />
            {range === 'custom' && (
              <>
                <Input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  containerClassName="w-40"
                />
                <Input
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  containerClassName="w-40"
                />
              </>
            )}
            <Button
              variant="outline"
              leftIcon={<Download className="h-4 w-4" />}
              onClick={handleExportTransfersCsv}
              disabled={completedTransfers.length === 0}
            >
              {t('analytics.exportCsv')}
            </Button>
          </div>
        </CardHeader>
      </Card>

      {state.error && <ErrorState description={state.error} onRetry={loadAnalytics} />}

      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {state.loading ? (
          Array.from({ length: 4 }).map((_, idx) => <StatCardSkeleton key={idx} />)
        ) : isManager ? (
          <>
            <StatCard
              title={t('analytics.activeProductsUnits')}
              value={`${metrics?.totalActiveProducts ?? 0} / ${metrics?.totalAvailableUnits ?? 0}`}
              subtitle={t('analytics.inventoryValueSub', {
                amount: formatINR(metrics?.totalInventoryValue || 0),
              })}
              icon={Boxes}
              tone="forest"
            />
            <StatCard
              title={t('analytics.estValueAtRisk')}
              value={formatINR(metrics?.estimatedValueAtRisk || 0)}
              subtitle={t('analytics.atRiskBatchesSub', {
                count: metrics?.atRiskBatches ?? 0,
              })}
              icon={AlertTriangle}
              tone="orange"
              badge={<Badge variant="medium">{t('common.estimated')}</Badge>}
            />
            <StatCard
              title={t('analytics.stockValueRecovered')}
              value={formatINR(metrics?.stockValueRecovered || 0)}
              subtitle={t('analytics.completedTransfersSub', {
                count: metrics?.completedTransfers ?? 0,
              })}
              icon={PackageCheck}
              tone="forest"
              badge={<Badge variant="low">{t('common.completed')}</Badge>}
            />
            <StatCard
              title={t('analytics.donatedDisposed')}
              value={`${metrics?.quantityDonated ?? 0} / ${metrics?.quantityDisposed ?? 0}`}
              subtitle={t('analytics.donatedDisposedSub')}
              icon={Trash2}
              tone="sage"
              badge={<Badge variant="mint">{t('common.completed')}</Badge>}
            />
          </>
        ) : (
          <>
            <StatCard
              title={t('analytics.completedTransfers')}
              value={String(metrics?.completedTransfers ?? 0)}
              subtitle={t('analytics.inSelectedPeriod')}
              icon={ArrowLeftRight}
              tone="forest"
            />
            <StatCard
              title={t('analytics.qtyReceived')}
              value={String(metrics?.quantityReceived ?? 0)}
              subtitle={t('analytics.unitsCollected')}
              icon={HeartHandshake}
              tone="sage"
            />
            <StatCard
              title={t('analytics.recoveredValue')}
              value={formatINR(metrics?.stockValueRecovered || 0)}
              subtitle={t('analytics.completedTransfers')}
              icon={IndianRupee}
              tone="forest"
            />
            <StatCard
              title={t('analytics.donationsLogged')}
              value={String(donationHistory.length)}
              subtitle={t('analytics.inSelectedPeriod')}
              icon={PackageCheck}
              tone="orange"
            />
          </>
        )}
      </section>

      {isManager && !state.loading && !state.error && (
        <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <Card className="lg:col-span-6">
            <CardHeader>
              <CardTitle>{t('analytics.healthDistTitle')}</CardTitle>
              <CardDescription>{t('analytics.healthDistDesc')}</CardDescription>
            </CardHeader>
            <CardContent className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={charts?.inventoryHealthDistribution || []}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={55}
                    outerRadius={90}
                    paddingAngle={3}
                  >
                    {(charts?.inventoryHealthDistribution || []).map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>

          <Card className="lg:col-span-6">
            <CardHeader>
              <CardTitle>{t('analytics.salesTrendTitle')}</CardTitle>
              <CardDescription>
                {t('analytics.salesTrendDesc', {
                  units: reports?.salesSummary?.totalUnitsSold || 0,
                  revenue: formatINR(reports?.salesSummary?.totalRevenue || 0),
                })}
              </CardDescription>
            </CardHeader>
            <CardContent className="h-72">
              {(charts?.salesTrend || []).length === 0 ? (
                <EmptyState title={t('analytics.noSalesInRange')} />
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={charts.salesTrend}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E3EBE5" vertical={false} />
                    <XAxis dataKey="date" tick={{ fill: '#718078', fontSize: 11 }} />
                    <YAxis tick={{ fill: '#718078', fontSize: 11 }} />
                    <Tooltip />
                    <Area
                      type="monotone"
                      dataKey="unitsSold"
                      name={t('analytics.unitsSoldLabel')}
                      stroke="#174A35"
                      fill="#A5C86A"
                      fillOpacity={0.35}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              )}
            </CardContent>
          </Card>

          <Card className="lg:col-span-6">
            <CardHeader>
              <CardTitle>{t('analytics.exposureByRiskTitle')}</CardTitle>
              <CardDescription>{t('analytics.exposureByRiskDesc')}</CardDescription>
            </CardHeader>
            <CardContent className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={charts?.riskDistribution || []}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E3EBE5" vertical={false} />
                  <XAxis dataKey="riskLevel" tick={{ fill: '#718078', fontSize: 12 }} />
                  <YAxis tick={{ fill: '#718078', fontSize: 12 }} />
                  <Tooltip />
                  <Bar
                    dataKey="exposure"
                    name={t('analytics.estExposureLabel')}
                    fill="#F3A447"
                    radius={[6, 6, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>

          <Card className="lg:col-span-6">
            <CardHeader>
              <CardTitle>{t('analytics.transferActivityTitle')}</CardTitle>
              <CardDescription>{t('analytics.transferActivityDesc')}</CardDescription>
            </CardHeader>
            <CardContent className="h-72">
              {(charts?.transferAndDonationActivity || []).length === 0 ? (
                <EmptyState title={t('analytics.noTransfersInRange')} />
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={charts.transferAndDonationActivity}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E3EBE5" vertical={false} />
                    <XAxis dataKey="date" tick={{ fill: '#718078', fontSize: 11 }} />
                    <YAxis tick={{ fill: '#718078', fontSize: 11 }} />
                    <Tooltip />
                    <Legend />
                    <Bar
                      dataKey="saleUnits"
                      name={t('analytics.saleTransferUnits')}
                      fill="#205A3B"
                      radius={[6, 6, 0, 0]}
                    />
                    <Bar
                      dataKey="donatedUnits"
                      name={t('analytics.donatedUnits')}
                      fill="#8DBB55"
                      radius={[6, 6, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </CardContent>
          </Card>
        </section>
      )}

      <Card>
        <CardHeader>
          <CardTitle>{t('analytics.reportTitle')}</CardTitle>
          <CardDescription>{t('analytics.reportDesc')}</CardDescription>
        </CardHeader>
        <CardContent>
          {state.loading ? (
            <TableSkeleton rows={4} />
          ) : (
            <Table
              columns={transferColumns}
              data={completedTransfers}
              keyField="_id"
              emptyState={
                <EmptyState
                  title={t('analytics.noCompletedTransfers')}
                  description={t('analytics.noCompletedTransfersDesc')}
                />
              }
            />
          )}
        </CardContent>
      </Card>
    </div>
  );
}

export default AnalyticsPage;
