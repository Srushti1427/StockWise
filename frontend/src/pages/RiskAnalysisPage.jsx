import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  AlertTriangle,
  Ban,
  IndianRupee,
  HelpCircle,
  ShieldAlert,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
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
  Modal,
  Select,
  StatCard,
  StatCardSkeleton,
  Table,
  TableSkeleton,
} from '../components/ui';
import {
  fetchDemandAnalysis,
  fetchRiskAnalysis,
} from '../services/analyticsService';

const RISK_BADGE_VARIANT = {
  HIGH: 'high',
  MEDIUM: 'medium',
  LOW: 'low',
  EXPIRED: 'high',
  UNSAFE: 'high',
};

/**
 * Explainable Expiry Risk, Demand Estimation, and Financial Exposure page.
 */
function RiskAnalysisPage() {
  const { t } = useTranslation();
  const [lookbackDays, setLookbackDays] = useState('14');
  const [riskFilter, setRiskFilter] = useState('all');
  const [expiryWindow, setExpiryWindow] = useState('all');
  const [selectedBatch, setSelectedBatch] = useState(null);

  const [state, setState] = useState({
    loading: true,
    error: '',
    summary: null,
    batches: [],
    demand: [],
  });

  const loadAnalysis = useCallback(async () => {
    setState((p) => ({ ...p, loading: true, error: '' }));
    try {
      const [riskRes, demandRes] = await Promise.all([
        fetchRiskAnalysis({
          lookbackDays,
          risk: riskFilter,
          expiryWindow,
        }),
        fetchDemandAnalysis({ lookbackDays }),
      ]);
      setState({
        loading: false,
        error: '',
        summary: riskRes.data.summary,
        batches: riskRes.data.batches || [],
        demand: demandRes.data.products || [],
      });
    } catch (err) {
      setState((p) => ({
        ...p,
        loading: false,
        error: err.message || t('risk.loadError'),
      }));
    }
  }, [lookbackDays, riskFilter, expiryWindow, t]);

  useEffect(() => {
    loadAnalysis();
  }, [loadAnalysis]);

  const summary = state.summary;

  const columns = [
    {
      key: 'productName',
      label: t('risk.colProductBatch'),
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
      label: t('risk.colShelfLife'),
      render: (row) => (
        <span className="font-medium">
          {row.remainingDays <= 0
            ? t('risk.expiredLabel')
            : t('common.daysLeftLabel', { days: row.remainingDays })}
        </span>
      ),
    },
    {
      key: 'velocity',
      label: t('risk.colVelocity'),
      render: (row) => (
        <div>
          <p className="font-medium">{t('common.perDay', { value: row.averageDailySales })}</p>
          <p className="text-[11px] text-sw-muted">{row.velocityStatus.replace(/_/g, ' ')}</p>
        </div>
      ),
    },
    {
      key: 'expectedAllocatedDemand',
      label: t('risk.colAllocatedDemand'),
      render: (row) => (
        <span>
          {row.expectedAllocatedDemand} {row.unit}
        </span>
      ),
    },
    {
      key: 'potentialSurplus',
      label: t('risk.colEstSurplus'),
      render: (row) => (
        <span className="font-semibold text-sw-charcoal">
          {row.potentialSurplus} {row.unit} ({row.potentialSurplusPct}%)
        </span>
      ),
    },
    {
      key: 'estimatedFinancialExposure',
      label: t('risk.colEstExposure'),
      render: (row) => (
        <span className="font-semibold text-sw-charcoal">
          {row.riskLevel === 'EXPIRED' || row.riskLevel === 'UNSAFE'
            ? `${formatINR(row.realizedExpiredLoss || 0)} ${t('risk.lossSuffix')}`
            : formatINR(row.estimatedFinancialExposure || 0)}
        </span>
      ),
    },
    {
      key: 'riskLevel',
      label: t('risk.colRisk'),
      render: (row) => (
        <Badge variant={RISK_BADGE_VARIANT[row.riskLevel] || 'neutral'}>
          {row.riskLevel}
        </Badge>
      ),
    },
    {
      key: 'explain',
      label: t('risk.colExplanation'),
      render: (row) => (
        <Button
          variant="outline"
          size="sm"
          leftIcon={<HelpCircle className="h-3.5 w-3.5" />}
          onClick={() => setSelectedBatch(row)}
        >
          {t('risk.whyBtn')}
        </Button>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {state.loading ? (
          Array.from({ length: 4 }).map((_, idx) => <StatCardSkeleton key={idx} />)
        ) : (
          <>
            <StatCard
              title={t('risk.estExposure')}
              value={formatINR(summary?.totalEstimatedExposure || 0)}
              subtitle={t('risk.estExposureSub')}
              icon={IndianRupee}
              tone="orange"
              badge={<Badge variant="medium">{t('risk.forecastBadge')}</Badge>}
            />
            <StatCard
              title={t('risk.realizedLoss')}
              value={formatINR(summary?.realizedExpiredLoss || 0)}
              subtitle={t('risk.realizedLossSub')}
              icon={Ban}
              tone="danger"
              badge={<Badge variant="high">{t('risk.realizedBadge')}</Badge>}
            />
            <StatCard
              title={t('risk.highRiskBatches')}
              value={String(summary?.countsByRisk?.HIGH || 0)}
              subtitle={t('risk.medLowSub', {
                med: summary?.countsByRisk?.MEDIUM || 0,
                low: summary?.countsByRisk?.LOW || 0,
              })}
              icon={ShieldAlert}
              tone="danger"
            />
            <StatCard
              title={t('risk.activeInvCost')}
              value={formatINR(summary?.totalActiveInventoryCost || 0)}
              subtitle={t('risk.lookbackSub', {
                days: summary?.lookbackDays || lookbackDays,
              })}
              icon={TrendingUp}
              tone="forest"
            />
          </>
        )}
      </section>

      <Card>
        <CardHeader className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-sw-orange" />
              {t('risk.tableTitle')}
            </CardTitle>
            <CardDescription>{t('risk.tableDesc')}</CardDescription>
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
            <Select
              aria-label={t('risk.lookback14')}
              value={lookbackDays}
              onChange={(e) => setLookbackDays(e.target.value)}
              options={[
                { value: '7', label: t('risk.lookback7') },
                { value: '14', label: t('risk.lookback14') },
                { value: '30', label: t('risk.lookback30') },
              ]}
            />
            <Select
              aria-label={t('risk.allRisks')}
              value={riskFilter}
              onChange={(e) => setRiskFilter(e.target.value)}
              options={[
                { value: 'all', label: t('risk.allRisks') },
                { value: 'HIGH', label: t('risk.highRisk') },
                { value: 'MEDIUM', label: t('risk.mediumRisk') },
                { value: 'LOW', label: t('risk.lowRisk') },
                { value: 'EXPIRED', label: t('risk.expiredBlocked') },
                { value: 'UNSAFE', label: t('risk.unsafeBlocked') },
              ]}
            />
            <Select
              aria-label={t('risk.allWindows')}
              value={expiryWindow}
              onChange={(e) => setExpiryWindow(e.target.value)}
              options={[
                { value: 'all', label: t('risk.allWindows') },
                { value: '7', label: t('risk.win7') },
                { value: '14', label: t('risk.win14') },
                { value: '30', label: t('risk.win30') },
              ]}
            />
          </div>
        </CardHeader>

        <CardContent>
          {state.loading ? (
            <TableSkeleton rows={5} />
          ) : state.error ? (
            <ErrorState description={state.error} onRetry={loadAnalysis} />
          ) : (
            <Table
              columns={columns}
              data={state.batches}
              keyField="batchId"
              emptyState={
                <EmptyState
                  title={t('risk.noMatches')}
                  description={t('risk.noMatchesDesc')}
                />
              }
            />
          )}
        </CardContent>
      </Card>

      {!state.loading && !state.error && state.demand.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>{t('risk.velocityTitle')}</CardTitle>
            <CardDescription>
              {t('risk.velocityDesc', { days: lookbackDays })}
            </CardDescription>
          </CardHeader>
          <CardContent className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
            {state.demand.map((prod) => (
              <div
                key={prod.productId}
                className="rounded-xl border border-sw-border bg-sw-bg/50 p-4 space-y-2"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-sw-charcoal">
                      {prod.productName}
                    </p>
                    <p className="text-xs text-sw-muted">{prod.sku}</p>
                  </div>
                  <Badge
                    variant={
                      prod.forecastConfidence === 'HIGH'
                        ? 'low'
                        : prod.forecastConfidence === 'MEDIUM'
                          ? 'medium'
                          : 'neutral'
                    }
                  >
                    {t('risk.confidenceBadge', { level: prod.forecastConfidence })}
                  </Badge>
                </div>
                <div className="flex justify-between text-xs sm:text-sm pt-1">
                  <span className="text-sw-muted">{t('risk.avgDailySales')}</span>
                  <span className="font-bold text-sw-forest">
                    {prod.averageDailySales} {prod.unit}
                  </span>
                </div>
                <div className="flex justify-between text-xs text-sw-muted">
                  <span>{t('risk.unitsSoldInPeriod', { days: prod.lookbackDays })}</span>
                  <span>{prod.unitsSoldInLookback}</span>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      <Modal
        isOpen={Boolean(selectedBatch)}
        onClose={() => setSelectedBatch(null)}
        title={t('risk.modalTitle', { name: selectedBatch?.productName || '' })}
        description={t('risk.modalDesc', {
          number: selectedBatch?.batchNumber || '',
          score: selectedBatch?.riskScore ?? 0,
        })}
        maxWidth="max-w-xl"
      >
        {selectedBatch && (
          <div className="space-y-4 text-sm text-sw-charcoal">
            <div className="rounded-xl border border-sw-border bg-sw-bg p-3.5">
              <p className="text-xs font-semibold uppercase tracking-wider text-sw-muted">
                {t('risk.whyAssigned')}
              </p>
              <p className="mt-1 font-medium text-sw-charcoal">
                {selectedBatch.riskReason}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs sm:text-sm">
              <div className="rounded-xl border border-sw-border p-3">
                <p className="text-sw-muted">{t('risk.remShelfLife')}</p>
                <p className="mt-0.5 font-bold">
                  {t('common.daysLeftLabel', { days: selectedBatch.remainingDays })}
                </p>
              </div>
              <div className="rounded-xl border border-sw-border p-3">
                <p className="text-sw-muted">{t('risk.avgDailyVelocity')}</p>
                <p className="mt-0.5 font-bold">
                  {selectedBatch.averageDailySales} {selectedBatch.unit}
                </p>
              </div>
              <div className="rounded-xl border border-sw-border p-3">
                <p className="text-sw-muted">{t('risk.allocatedDemand')}</p>
                <p className="mt-0.5 font-bold">
                  {selectedBatch.expectedAllocatedDemand} {selectedBatch.unit}
                </p>
              </div>
              <div className="rounded-xl border border-sw-border p-3">
                <p className="text-sw-muted">{t('risk.potentialSurplus')}</p>
                <p className="mt-0.5 font-bold">
                  {selectedBatch.potentialSurplus} {selectedBatch.unit}
                </p>
              </div>
            </div>

            <div className="space-y-1.5 rounded-xl bg-sw-mint/60 p-3.5 text-xs text-sw-forest">
              <p className="font-semibold">{t('risk.assumptionsTitle')}</p>
              <p>• {selectedBatch.assumptions?.formula}</p>
              <p>• {selectedBatch.assumptions?.surplusFormula}</p>
              <p>• {selectedBatch.assumptions?.exposureNote}</p>
            </div>

            <div className="space-y-2">
              <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-sw-muted">
                <Sparkles className="h-3.5 w-3.5 text-sw-orange" />
                {t('risk.recommendedActions')}
              </p>
              {selectedBatch.recommendations?.map((rec, idx) => (
                <div
                  key={idx}
                  className="rounded-xl border border-sw-border p-3 text-xs sm:text-sm"
                >
                  <p className="font-semibold text-sw-charcoal">{rec.title}</p>
                  <p className="mt-0.5 text-sw-muted">{rec.reason}</p>
                </div>
              ))}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

export default RiskAnalysisPage;
