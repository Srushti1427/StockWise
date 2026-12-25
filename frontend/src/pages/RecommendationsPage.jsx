import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Ban, Sparkles } from 'lucide-react';
import {
  Badge,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  EmptyState,
  ErrorState,
  Select,
  TableSkeleton,
} from '../components/ui';
import { fetchRecommendations } from '../services/analyticsService';
import { formatINR } from '../utils/currency';

const PRIORITY_BADGE = {
  HIGH: 'high',
  MEDIUM: 'medium',
  LOW: 'low',
};

/**
 * Preventive Recommendations page driven by the StockWise Risk Engine.
 */
function RecommendationsPage() {
  const { t } = useTranslation();
  const [priority, setPriority] = useState('all');
  const [state, setState] = useState({
    loading: true,
    error: '',
    items: [],
  });

  const loadRecommendations = useCallback(async () => {
    setState((p) => ({ ...p, loading: true, error: '' }));
    try {
      const res = await fetchRecommendations({ priority });
      setState({
        loading: false,
        error: '',
        items: res.data.items || [],
      });
    } catch (err) {
      setState((p) => ({
        ...p,
        loading: false,
        error: err.message || t('recommendations.loadError'),
      }));
    }
  }, [priority, t]);

  useEffect(() => {
    loadRecommendations();
  }, [loadRecommendations]);

  return (
    <Card>
      <CardHeader className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <CardTitle className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-sw-orange" />
            {t('recommendations.title')}
          </CardTitle>
          <CardDescription>{t('recommendations.subtitle')}</CardDescription>
        </div>

        <Select
          aria-label={t('recommendations.allPriorities')}
          value={priority}
          onChange={(e) => setPriority(e.target.value)}
          containerClassName="sm:w-48"
          options={[
            { value: 'all', label: t('recommendations.allPriorities') },
            { value: 'HIGH', label: t('recommendations.highPriority') },
            { value: 'MEDIUM', label: t('recommendations.mediumPriority') },
            { value: 'LOW', label: t('recommendations.lowPriority') },
          ]}
        />
      </CardHeader>

      <CardContent className="space-y-3">
        {state.loading ? (
          <TableSkeleton rows={4} />
        ) : state.error ? (
          <ErrorState description={state.error} onRetry={loadRecommendations} />
        ) : state.items.length === 0 ? (
          <EmptyState
            icon={Sparkles}
            title={t('recommendations.emptyTitle')}
            description={t('recommendations.emptyDesc')}
          />
        ) : (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {state.items.map((rec, idx) => (
              <div
                key={`${rec.batchId}-${rec.actionType}-${idx}`}
                className="flex flex-col justify-between gap-3 rounded-2xl border border-sw-border bg-white p-4 shadow-card"
              >
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Badge variant={PRIORITY_BADGE[rec.priority] || 'mint'}>
                      {rec.priority} · {rec.actionType.replace(/_/g, ' ')}
                    </Badge>
                    {rec.blockedFromRedistribution && (
                      <Badge variant="high">
                        <Ban className="h-3 w-3" />
                        {t('recommendations.blockedBadge')}
                      </Badge>
                    )}
                  </div>
                  <p className="text-sm font-semibold text-sw-charcoal">
                    {rec.title}
                  </p>
                  <p className="text-xs text-sw-muted">{rec.reason}</p>
                </div>

                <div className="flex items-center justify-between border-t border-sw-border/70 pt-2.5 text-xs text-sw-muted">
                  <span>{t('recommendations.batchLabel', { number: rec.batchNumber })}</span>
                  <span>
                    {t('recommendations.estExposureLabel', {
                      amount: formatINR(rec.estimatedFinancialExposure || 0),
                    })}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export default RecommendationsPage;
