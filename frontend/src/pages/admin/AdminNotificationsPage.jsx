import { useCallback, useEffect, useState } from 'react';
import { Bell, Megaphone, Send } from 'lucide-react';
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
  Pagination,
  Select,
  Table,
  TableSkeleton,
} from '../../components/ui';
import {
  fetchAdminNotifications,
  sendAdminAnnouncement,
} from '../../services/adminService';
import { ROLES } from '../../utils/roles';

function AdminNotificationsPage() {
  const [category, setCategory] = useState('');
  const [page, setPage] = useState(1);

  const [items, setItems] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');

  const [announcement, setAnnouncement] = useState({
    targetRole: 'ALL',
    title: '',
    description: '',
    titleHi: '',
    descriptionHi: '',
    titleMr: '',
    descriptionMr: '',
  });
  const [sending, setSending] = useState(false);

  const loadNotifications = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const response = await fetchAdminNotifications({
        category: category || undefined,
        page,
        limit: 12,
      });
      setItems(response.data?.items || []);
      setPagination(response.data?.pagination || { page: 1, totalPages: 1, total: 0 });
    } catch (err) {
      setError(err.message || 'Unable to load platform notifications.');
    } finally {
      setLoading(false);
    }
  }, [category, page]);

  useEffect(() => {
    loadNotifications();
  }, [loadNotifications]);

  const handleSendAnnouncement = async (event) => {
    event.preventDefault();
    if (!announcement.title.trim() || !announcement.description.trim()) return;
    setSending(true);
    setError('');
    try {
      const translations = {};
      if (announcement.titleHi.trim() || announcement.descriptionHi.trim()) {
        translations.hi = {
          title: announcement.titleHi.trim() || announcement.title.trim(),
          description: announcement.descriptionHi.trim() || announcement.description.trim(),
        };
      }
      if (announcement.titleMr.trim() || announcement.descriptionMr.trim()) {
        translations.mr = {
          title: announcement.titleMr.trim() || announcement.title.trim(),
          description: announcement.descriptionMr.trim() || announcement.description.trim(),
        };
      }

      const response = await sendAdminAnnouncement({
        targetRole: announcement.targetRole,
        title: announcement.title.trim(),
        description: announcement.description.trim(),
        translations,
      });
      setToast(
        `Announcement sent to ${response.data?.sentCount ?? 0} active recipient(s).`
      );
      setAnnouncement({
        targetRole: 'ALL',
        title: '',
        description: '',
        titleHi: '',
        descriptionHi: '',
        titleMr: '',
        descriptionMr: '',
      });
      loadNotifications();
    } catch (err) {
      setError(err.message || 'Failed to send announcement.');
    } finally {
      setSending(false);
    }
  };

  const columns = [
    {
      key: 'title',
      label: 'Notification',
      render: (row) => (
        <div>
          <p className="font-semibold text-sw-charcoal">{row.title}</p>
          <p className="text-xs text-sw-muted">{row.description}</p>
        </div>
      ),
    },
    {
      key: 'recipient',
      label: 'Recipient',
      render: (row) => (
        <div className="text-xs">
          <p className="font-medium text-sw-charcoal">
            {row.recipient?.organizationName || row.recipient?.fullName || 'User'}
          </p>
          <p className="text-sw-muted">{row.recipient?.email}</p>
        </div>
      ),
    },
    {
      key: 'category',
      label: 'Category',
      render: (row) => <Badge variant="info">{row.category}</Badge>,
    },
    {
      key: 'createdAt',
      label: 'Timestamp',
      render: (row) => (
        <span className="text-xs text-sw-muted">
          {new Date(row.createdAt).toLocaleString('en-IN')}
        </span>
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

      {error && <ErrorState title="Notification Error" description={error} onRetry={loadNotifications} />}

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Megaphone className="h-5 w-5 text-sw-forest" />
            Send Platform Announcement (English / Hindi / Marathi)
          </CardTitle>
          <CardDescription>
            Broadcast important updates to all users or a specific role.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSendAnnouncement} className="space-y-4">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <Select
                label="Target Audience"
                value={announcement.targetRole}
                onChange={(e) =>
                  setAnnouncement((p) => ({ ...p, targetRole: e.target.value }))
                }
              >
                <option value="ALL">All Active Users</option>
                <option value={ROLES.BUSINESS_MANAGER}>Business Managers</option>
                <option value={ROLES.RECEIVING_BUSINESS}>Receiving Businesses</option>
                <option value={ROLES.RECOVERY_ORGANIZATION}>Recovery Organizations</option>
              </Select>
              <Input
                label="Title (English)"
                value={announcement.title}
                onChange={(e) =>
                  setAnnouncement((p) => ({ ...p, title: e.target.value }))
                }
                placeholder="e.g., Scheduled Maintenance Window"
                required
              />
            </div>

            <Input
              label="Message (English)"
              value={announcement.description}
              onChange={(e) =>
                setAnnouncement((p) => ({ ...p, description: e.target.value }))
              }
              placeholder="Write the announcement details..."
              required
            />

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <Input
                label="Hindi Title (हिन्दी - Optional)"
                value={announcement.titleHi}
                onChange={(e) =>
                  setAnnouncement((p) => ({ ...p, titleHi: e.target.value }))
                }
                placeholder="हिन्दी शीर्षक"
              />
              <Input
                label="Hindi Message (हिन्दी - Optional)"
                value={announcement.descriptionHi}
                onChange={(e) =>
                  setAnnouncement((p) => ({ ...p, descriptionHi: e.target.value }))
                }
                placeholder="हिन्दी संदेश"
              />
              <Input
                label="Marathi Title (मराठी - Optional)"
                value={announcement.titleMr}
                onChange={(e) =>
                  setAnnouncement((p) => ({ ...p, titleMr: e.target.value }))
                }
                placeholder="मराठी शीर्षक"
              />
              <Input
                label="Marathi Message (मराठी - Optional)"
                value={announcement.descriptionMr}
                onChange={(e) =>
                  setAnnouncement((p) => ({ ...p, descriptionMr: e.target.value }))
                }
                placeholder="मराठी संदेश"
              />
            </div>

            <div className="flex justify-end">
              <Button
                type="submit"
                variant="primary"
                loading={sending}
                leftIcon={<Send className="h-4 w-4" />}
              >
                Send Announcement
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <CardTitle className="flex items-center gap-2">
            <Bell className="h-5 w-5 text-sw-forest" />
            Platform Notification History
          </CardTitle>
          <Select
            value={category}
            onChange={(e) => {
              setCategory(e.target.value);
              setPage(1);
            }}
            className="w-full sm:w-48"
          >
            <option value="">All Categories</option>
            <option value="SYSTEM">System / Announcements</option>
            <option value="INVENTORY">Inventory Alerts</option>
            <option value="BILLING">Billing</option>
            <option value="TRANSFER">Stock Transfers</option>
          </Select>
        </CardHeader>
        <CardContent>
          {loading ? (
            <TableSkeleton rows={6} cols={4} />
          ) : items.length === 0 ? (
            <EmptyState title="No notifications" description="No notifications recorded yet." />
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
    </div>
  );
}

export default AdminNotificationsPage;

