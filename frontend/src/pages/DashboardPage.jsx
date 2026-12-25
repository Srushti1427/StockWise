import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  AlertTriangle,
  ArrowLeftRight,
  BarChart3,
  Boxes,
  IndianRupee,
  HeartHandshake,
  PackageCheck,
  Plus,
  Send,
  ShieldAlert,
  ShoppingBag,
  Store,
  TrendingUp,
} from 'lucide-react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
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
  StatCard,
  StatCardSkeleton,
  Table,
  TableSkeleton,
} from '../components/ui';
import { useAuth } from '../hooks/useAuth';
import { ROLES } from '../utils/roles';
import { fetchDashboardAnalytics } from '../services/analyticsService';
import { getFriendlyErrorMessage } from '../utils/friendlyError';

/**
 * Live database-backed Dashboard page scoped to the authenticated user's role.
 */
function DashboardPage() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const navigate = useNavigate();
  const isManager = user?.role === ROLES.BUSINESS_MANAGER;

  const [state, setState] = useState({
    loading: true,
    error: '',
    data: null,
  });

  const loadDashboard = useCallback(async () => {
    setState((p) => ({ ...p, loading: true, error: '' }));
    try {
      const res = await fetchDashboardAnalytics({ range: '30d' });
      setState({ loading: false, error: '', data: res.data });
    } catch (err) {
      setState({
        loading: false,
        error: getFriendlyErrorMessage(err, t, 'dashboard.loadError'),
        data: null,
      });
    }
  }, [t]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  if (state.error) {
    return <ErrorState description={state.error} onRetry={loadDashboard} />;
  }

  const metrics = state.data?.metrics;
  const charts = state.data?.charts;
  const topAtRisk = state.data?.topAtRiskProducts || [];
  const recentTransfers = state.data?.reports?.completedTransfers?.slice(0, 5) || [];

  const atRiskColumns = [
    {
      key: 'productName',
      label: t('dashboard.colProductBatch'),
      render: (row) => (
        <div>
          <p className="font-semibold text-sw-charcoal">{row.productName}</p>
          <p className="text-xs text-sw-muted">
            {row.batchNumber} · {row.availableQuantity} {row.unit}
          </p>
        </div>
      ),
    },
    {
      key: 'remainingDays',
      label: t('dashboard.colExpiresIn'),
      render: (row) => <span>{t('common.daysLeft', { days: row.remainingDays })}</span>,
    },
    {
      key: 'estimatedFinancialExposure',
      label: t('dashboard.colEstExposure'),
      render: (row) => (
        <span className="font-semibold">
          {formatINR(row.estimatedFinancialExposure || 0)}
        </span>
      ),
    },
    {
      key: 'riskLevel',
      label: t('dashboard.colRisk'),
      render: (row) => (
        <Badge variant={row.riskLevel === 'HIGH' ? 'high' : 'medium'}>
          {row.riskLevel}
        </Badge>
      ),
    },
  ];

  const managerQuickActions = [
    { label: t('dashboard.actionAddItem'), icon: Plus, to: '/inventory/new', variant: 'primary' },
    { label: t('dashboard.actionViewStock'), icon: Boxes, to: '/inventory', variant: 'outline' },
    { label: t('dashboard.actionSellItem'), icon: ShoppingBag, to: '/sales', variant: 'primary' },
    { label: t('dashboard.actionCheckStock'), icon: ShieldAlert, to: '/risk-analysis', variant: 'outline' },
    { label: t('dashboard.actionSendStock'), icon: Send, to: '/marketplace/new', variant: 'outline' },
    { label: t('dashboard.actionReceiveStock'), icon: ArrowLeftRight, to: '/transfers', variant: 'outline' },
  ];

  const receiverQuickActions = [
    { label: t('dashboard.actionBrowseExtra'), icon: Store, to: '/marketplace', variant: 'primary' },
    { label: t('dashboard.actionReceiveStock'), icon: ArrowLeftRight, to: '/transfers', variant: 'outline' },
    ...(user?.role === ROLES.RECOVERY_ORGANIZATION
      ? [{ label: t('dashboard.actionShopReports'), icon: BarChart3, to: '/analytics', variant: 'outline' }]
      : []),
  ];

  const quickActions = isManager ? managerQuickActions : receiverQuickActions;

  return (
    <div className="space-y-6">
      {/* Prominent Quick Shop Actions */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle>{t('dashboard.quickActionsTitle')}</CardTitle>
          <CardDescription>{t('dashboard.quickActionsDesc')}</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
            {quickActions.map(({ label, icon: Icon, to, variant }) => (
              <Button
                key={to}
                variant={variant}
                fullWidth
                leftIcon={<Icon className="h-4.5 w-4.5 shrink-0" />}
                onClick={() => navigate(to)}
              >
                {label}
              </Button>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* KPI Cards */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {state.loading ? (
          Array.from({ length: 4 }).map((_, idx) => <StatCardSkeleton key={idx} />)
        ) : isManager ? (
          <>
            <StatCard
              title={t('dashboard.totalActiveProducts')}
              value={String(metrics?.totalActiveProducts ?? 0)}
              subtitle={t('dashboard.sellableUnitsSubtitle', {
                count: metrics?.totalAvailableUnits ?? 0,
              })}
              icon={Boxes}
              tone="forest"
            />
            <StatCard
              title={t('dashboard.totalInventoryValue')}
              value={formatINR(metrics?.totalInventoryValue || 0)}
              subtitle={t('dashboard.activeStockCostSubtitle')}
              icon={IndianRupee}
              tone="sage"
            />
            <StatCard
              title={t('dashboard.atRiskBatches')}
              value={String(metrics?.atRiskBatches ?? 0)}
              subtitle={t('dashboard.estExposureSubtitle', {
                amount: formatINR(metrics?.estimatedValueAtRisk || 0),
              })}
              icon={ShieldAlert}
              tone="orange"
              badge={<Badge variant="medium">{t('common.estimated')}</Badge>}
            />
            <StatCard
              title={t('dashboard.stockValueRecovered')}
              value={formatINR(metrics?.stockValueRecovered || 0)}
              subtitle={t('dashboard.completedTransfersSubtitle', {
                count: metrics?.completedTransfers ?? 0,
              })}
              icon={PackageCheck}
              tone="forest"
              badge={<Badge variant="low">{t('common.completed')}</Badge>}
            />
          </>
        ) : (
          <>
            <StatCard
              title={t('dashboard.completedTransfers')}
              value={String(metrics?.completedTransfers ?? 0)}
              subtitle={t('dashboard.last30Days')}
              icon={PackageCheck}
              tone="forest"
            />
            <StatCard
              title={t('dashboard.unitsReceived')}
              value={String(metrics?.quantityReceived ?? 0)}
              subtitle={t('dashboard.completedCollections')}
              icon={ArrowLeftRight}
              tone="sage"
            />
            <StatCard
              title={t('dashboard.stockValueRecovered')}
              value={formatINR(metrics?.stockValueRecovered || 0)}
              subtitle={t('dashboard.realizedRecoveryValue')}
              icon={HeartHandshake}
              tone="forest"
            />
            <StatCard
              title={t('dashboard.pendingRequests')}
              value={String(metrics?.pendingRequests ?? 0)}
              subtitle={t('dashboard.approvedInTransit', {
                count: metrics?.approvedInTransit ?? 0,
              })}
              icon={TrendingUp}
              tone="orange"
            />
          </>
        )}
      </section>

      {isManager ? (
        <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <Card className="lg:col-span-6">
            <CardHeader className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <CardTitle>{t('dashboard.expiryRiskHorizon')}</CardTitle>
                <CardDescription>
                  {t('dashboard.activeUnitsByShelfLife')}
                </CardDescription>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => navigate('/analytics')}
              >
                {t('dashboard.fullAnalytics')}
              </Button>
            </CardHeader>
            <CardContent>
              {state.loading ? (
                <TableSkeleton rows={4} />
              ) : (
                <div className="h-64 w-full min-w-0">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={charts?.expiryRiskTrend || []}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E3EBE5" vertical={false} />
                      <XAxis dataKey="window" tick={{ fill: '#718078', fontSize: 12 }} />
                      <YAxis tick={{ fill: '#718078', fontSize: 12 }} />
                      <Tooltip />
                      <Bar
                        dataKey="units"
                        name={t('dashboard.unitsLabel')}
                        fill="#8DBB55"
                        radius={[6, 6, 0, 0]}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </CardContent>
          </Card>

          <Card className="lg:col-span-6">
            <CardHeader className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <AlertTriangle className="h-4.5 w-4.5 text-sw-orange" />
                  {t('dashboard.topAtRiskBatches')}
                </CardTitle>
                <CardDescription>{t('dashboard.highestExposure')}</CardDescription>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => navigate('/risk-analysis')}
              >
                {t('dashboard.viewRiskEngine')}
              </Button>
            </CardHeader>
            <CardContent>
              {state.loading ? (
                <TableSkeleton rows={4} />
              ) : (
                <Table
                  columns={atRiskColumns}
                  data={topAtRisk}
                  keyField="batchId"
                  emptyState={
                    <EmptyState
                      title={t('dashboard.noAtRiskBatches')}
                      description={t('dashboard.noAtRiskDesc')}
                      actionLabel={t('dashboard.goToInventory')}
                      onAction={() => navigate('/inventory')}
                    />
                  }
                />
              )}
            </CardContent>
          </Card>
        </section>
      ) : (
        <Card>
          <CardHeader className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle>{t('dashboard.recentCompletedTransfers')}</CardTitle>
              <CardDescription>
                {t('dashboard.surplusReceivedBy', { org: user?.organizationName })}
              </CardDescription>
            </div>
            <Button
              variant="primary"
              size="sm"
              onClick={() => navigate('/marketplace')}
            >
              {t('dashboard.browseMarketplace')}
            </Button>
          </CardHeader>
          <CardContent>
            {recentTransfers.length === 0 ? (
              <EmptyState
                title={t('dashboard.noCompletedTransfers')}
                description={t('dashboard.noCompletedTransfersDesc')}
                actionLabel={t('dashboard.browseMarketplace')}
                onAction={() => navigate('/marketplace')}
              />
            ) : (
              <div className="space-y-2.5">
                {recentTransfers.map((tr) => (
                  <div
                    key={tr._id}
                    className="flex items-center justify-between rounded-xl border border-sw-border px-4 py-3 text-sm"
                  >
                    <div>
                      <p className="font-semibold text-sw-charcoal">{tr.product?.name}</p>
                      <p className="text-xs text-sw-muted">
                        {tr.seller?.organizationName} · {tr.requestedQuantity}{' '}
                        {tr.product?.unit}
                      </p>
                    </div>
                    <Badge variant="low">{tr.listingType}</Badge>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}

export default DashboardPage;
