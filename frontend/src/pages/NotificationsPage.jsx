import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Bell, Check, CheckCheck, Trash2 } from 'lucide-react';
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
  Pagination,
  Select,
  TableSkeleton,
} from '../components/ui';
import { fetchNotifications } from '../services/notificationService';
import { useNotifications } from '../context/NotificationContext';
import { getFriendlyErrorMessage } from '../utils/friendlyError';

const SEVERITY_BADGE = {
  ERROR: 'high',
  WARNING: 'medium',
  SUCCESS: 'low',
  INFO: 'mint',
};

/**
 * Dedicated Notification History page with filters, pagination, and read/delete actions.
 */
function NotificationsPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const {
    markAsRead,
    markAllAsRead,
    removeNotification,
    refreshNotifications,
  } = useNotifications();

  const [category, setCategory] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [page, setPage] = useState(1);
  const [state, setState] = useState({
    loading: true,
    error: '',
    items: [],
    unreadCount: 0,
    pagination: { page: 1, totalPages: 1, total: 0 },
  });

  const loadList = useCallback(async () => {
    setState((p) => ({ ...p, loading: true, error: '' }));
    try {
      const res = await fetchNotifications({
        page,
        limit: 15,
        category,
        unreadOnly: statusFilter === 'unread' ? 'true' : undefined,
      });
      setState({
        loading: false,
        error: '',
        items: res.data.items || [],
        unreadCount: res.data.unreadCount || 0,
        pagination: res.data.pagination || { page: 1, totalPages: 1, total: 0 },
      });
    } catch (err) {
      setState((p) => ({
        ...p,
        loading: false,
        error: getFriendlyErrorMessage(err, t),
      }));
    }
  }, [page, category, statusFilter, t]);

  useEffect(() => {
    loadList();
  }, [loadList]);

  const handleOpenNotification = async (item) => {
    if (!item.isRead) {
      await markAsRead(item._id);
    }
    navigate(item.actionUrl || '/');
  };

  const handleMarkRead = async (id) => {
    await markAsRead(id);
    setState((p) => ({
      ...p,
      unreadCount: Math.max(0, p.unreadCount - 1),
      items: p.items.map((n) => (n._id === id ? { ...n, isRead: true } : n)),
    }));
  };

  const handleMarkAll = async () => {
    await markAllAsRead();
    setState((p) => ({
      ...p,
      unreadCount: 0,
      items: p.items.map((n) => ({ ...n, isRead: true })),
    }));
  };

  const handleDelete = async (id) => {
    await removeNotification(id);
    await loadList();
    await refreshNotifications();
  };

  return (
    <Card>
      <CardHeader className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <CardTitle className="flex items-center gap-2">
            <Bell className="h-5 w-5 text-sw-forest" />
            {t('notifications.historyTitle')}
          </CardTitle>
          <CardDescription>
            {t('notifications.unreadSummary', { count: state.unreadCount })}
          </CardDescription>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            containerClassName="w-36"
            options={[
              { value: 'all', label: t('notifications.filterAll') },
              { value: 'unread', label: t('notifications.filterUnread') },
            ]}
          />
          <Select
            value={category}
            onChange={(e) => {
              setCategory(e.target.value);
              setPage(1);
            }}
            containerClassName="w-40"
            options={[
              { value: 'all', label: t('notifications.catAll') },
              { value: 'TRANSFER', label: t('notifications.catTransfer') },
              { value: 'INVENTORY', label: t('notifications.catInventory') },
              { value: 'BILLING', label: t('notifications.catBilling') },
              { value: 'SYSTEM', label: t('notifications.catSystem') },
            ]}
          />
          {state.unreadCount > 0 && (
            <Button
              variant="outline"
              size="sm"
              leftIcon={<CheckCheck className="h-4 w-4" />}
              onClick={handleMarkAll}
            >
              {t('notifications.markAllRead')}
            </Button>
          )}
        </div>
      </CardHeader>

      <CardContent className="space-y-3">
        {state.loading ? (
          <TableSkeleton rows={5} />
        ) : state.error ? (
          <ErrorState description={state.error} onRetry={loadList} />
        ) : state.items.length === 0 ? (
          <EmptyState
            icon={Bell}
            title={t('notifications.emptyTitle')}
            description={t('notifications.emptyDesc')}
          />
        ) : (
          <>
            <div className="space-y-2.5">
              {state.items.map((item) => (
                <div
                  key={item._id}
                  className={`flex flex-col gap-3 rounded-2xl border p-4 transition-colors sm:flex-row sm:items-center sm:justify-between ${
                    item.isRead
                      ? 'border-sw-border bg-white'
                      : 'border-sw-sage bg-sw-mint/35'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => handleOpenNotification(item)}
                    className="min-w-0 flex-1 text-left"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      {!item.isRead && (
                        <span className="h-2.5 w-2.5 rounded-full bg-sw-orange shrink-0" />
                      )}
                      <p className="text-sm font-bold text-sw-charcoal">
                        {item.title}
                      </p>
                      <Badge variant={SEVERITY_BADGE[item.severity] || 'mint'}>
                        {item.category}
                      </Badge>
                    </div>
                    <p className="mt-1 text-xs sm:text-sm text-sw-muted">
                      {item.description}
                    </p>
                    <p className="mt-1.5 text-[11px] text-sw-muted">
                      {new Date(item.createdAt).toLocaleString('en-IN')}
                    </p>
                  </button>

                  <div className="flex shrink-0 items-center gap-2">
                    {!item.isRead && (
                      <Button
                        variant="outline"
                        size="sm"
                        leftIcon={<Check className="h-3.5 w-3.5" />}
                        onClick={() => handleMarkRead(item._id)}
                      >
                        {t('notifications.markRead')}
                      </Button>
                    )}
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleDelete(item._id)}
                      aria-label={t('notifications.deleteLabel')}
                    >
                      <Trash2 className="h-4 w-4 text-sw-danger" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>

            <Pagination
              currentPage={state.pagination.page}
              totalPages={state.pagination.totalPages}
              totalItems={state.pagination.total}
              onPageChange={setPage}
            />
          </>
        )}
      </CardContent>
    </Card>
  );
}

export default NotificationsPage;

