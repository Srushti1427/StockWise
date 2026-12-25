import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Building2,
  Edit3,
  Eye,
  HeartHandshake,
  Search,
  ShieldCheck,
  Store,
  UserCheck,
  UserX,
  Users,
} from 'lucide-react';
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
  StatCard,
  Table,
  TableSkeleton,
} from '../../components/ui';
import { fetchAdminUsers, updateAdminUser } from '../../services/adminService';
import { ROLES, getRoleMeta } from '../../utils/roles';

function AdminUsersPage({ businessesOnly = false }) {
  const [searchParams, setSearchParams] = useSearchParams();
  const [search, setSearch] = useState(searchParams.get('search') || '');
  const [roleFilter, setRoleFilter] = useState(
    businessesOnly ? ROLES.BUSINESS_MANAGER : searchParams.get('role') || ''
  );
  const [statusFilter, setStatusFilter] = useState(searchParams.get('status') || '');
  const [page, setPage] = useState(1);

  const [users, setUsers] = useState([]);
  const [countsByRole, setCountsByRole] = useState({});
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');

  const [editingUser, setEditingUser] = useState(null);
  const [editForm, setEditForm] = useState({
    fullName: '',
    organizationName: '',
    phone: '',
    city: '',
  });
  const [saving, setSaving] = useState(false);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const response = await fetchAdminUsers({
        search: search.trim() || undefined,
        role: roleFilter || undefined,
        status: statusFilter || undefined,
        page,
        limit: 12,
      });
      setUsers(response.data?.items || []);
      setCountsByRole(response.data?.countsByRole || {});
      setPagination(response.data?.pagination || { page: 1, totalPages: 1, total: 0 });
    } catch (err) {
      setError(err.message || 'Unable to load users.');
    } finally {
      setLoading(false);
    }
  }, [search, roleFilter, statusFilter, page]);

  useEffect(() => {
    const paramSearch = searchParams.get('search') || '';
    if (paramSearch && paramSearch !== search) {
      setSearch(paramSearch);
    }
  }, [searchParams, search]);

  useEffect(() => {
    if (businessesOnly && !roleFilter) {
      setRoleFilter(ROLES.BUSINESS_MANAGER);
    }
  }, [businessesOnly, roleFilter]);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  const handleToggleStatus = async (record) => {
    const nextStatus = record.status === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE';
    try {
      await updateAdminUser(record._id, { status: nextStatus });
      setToast(`${record.fullName} marked as ${nextStatus}.`);
      loadUsers();
    } catch (err) {
      setError(err.message || 'Failed to update account status.');
    }
  };

  const openEditModal = (record) => {
    setEditingUser(record);
    setEditForm({
      fullName: record.fullName || '',
      organizationName: record.organizationName || '',
      phone: record.contactInfo?.phone || '',
      city: record.address?.city || '',
    });
  };

  const handleSaveEdit = async (event) => {
    event.preventDefault();
    if (!editingUser) return;
    setSaving(true);
    try {
      await updateAdminUser(editingUser._id, {
        fullName: editForm.fullName,
        organizationName: editForm.organizationName,
        contactInfo: { phone: editForm.phone },
        address: { city: editForm.city },
      });
      setToast(`Updated profile for ${editForm.fullName}.`);
      setEditingUser(null);
      loadUsers();
    } catch (err) {
      setError(err.message || 'Failed to update user details.');
    } finally {
      setSaving(false);
    }
  };

  const columns = [
    {
      key: 'fullName',
      label: 'User & Business',
      render: (row) => (
        <div className="min-w-0">
          <p className="font-semibold text-sw-charcoal">{row.fullName}</p>
          <p className="text-xs text-sw-muted">{row.organizationName}</p>
          <p className="text-xs text-sw-muted">{row.email}</p>
        </div>
      ),
    },
    {
      key: 'role',
      label: 'Role',
      render: (row) => {
        const meta = getRoleMeta(row.role);
        const variant =
          row.role === ROLES.ADMIN
            ? 'forest'
            : row.role === ROLES.BUSINESS_MANAGER
              ? 'info'
              : row.role === ROLES.RECEIVING_BUSINESS
                ? 'warning'
                : 'success';
        return <Badge variant={variant}>{meta.shortLabel}</Badge>;
      },
    },
    {
      key: 'status',
      label: 'Status',
      render: (row) => (
        <Badge variant={row.status === 'ACTIVE' ? 'success' : 'danger'}>
          {row.status}
        </Badge>
      ),
    },
    {
      key: 'lastLoginAt',
      label: 'Last Login',
      render: (row) =>
        row.lastLoginAt ? (
          <span className="text-xs text-sw-charcoal">
            {new Date(row.lastLoginAt).toLocaleString('en-IN')}
          </span>
        ) : (
          <span className="text-xs text-sw-muted">Never</span>
        ),
    },
    {
      key: 'createdAt',
      label: 'Registered',
      render: (row) => (
        <span className="text-xs text-sw-muted">
          {new Date(row.createdAt).toLocaleDateString('en-IN')}
        </span>
      ),
    },
    {
      key: 'actions',
      label: 'Actions',
      render: (row) => (
        <div className="flex flex-wrap items-center gap-2">
          <Link
            to={`/admin/users/${row._id}`}
            className="inline-flex items-center gap-1 rounded-lg border border-sw-border bg-white px-2.5 py-1 text-xs font-medium text-sw-forest hover:bg-sw-mint"
          >
            <Eye className="h-3.5 w-3.5" />
            Profile
          </Link>
          <button
            type="button"
            onClick={() => openEditModal(row)}
            className="inline-flex items-center gap-1 rounded-lg border border-sw-border bg-white px-2.5 py-1 text-xs font-medium text-sw-charcoal hover:bg-sw-bg"
          >
            <Edit3 className="h-3.5 w-3.5" />
            Edit
          </button>
          {row.role !== ROLES.ADMIN && (
            <button
              type="button"
              onClick={() => handleToggleStatus(row)}
              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium ${
                row.status === 'ACTIVE'
                  ? 'border border-red-200 bg-red-50 text-red-700 hover:bg-red-100'
                  : 'border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
              }`}
            >
              {row.status === 'ACTIVE' ? (
                <>
                  <UserX className="h-3.5 w-3.5" />
                  Deactivate
                </>
              ) : (
                <>
                  <UserCheck className="h-3.5 w-3.5" />
                  Activate
                </>
              )}
            </button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      {/* Role Count Summary Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          title="Business Managers"
          value={countsByRole[ROLES.BUSINESS_MANAGER] ?? 0}
          icon={Store}
          tone="forest"
        />
        <StatCard
          title="Receiving Businesses"
          value={countsByRole[ROLES.RECEIVING_BUSINESS] ?? 0}
          icon={Building2}
          tone="sage"
        />
        <StatCard
          title="Recovery Orgs"
          value={countsByRole[ROLES.RECOVERY_ORGANIZATION] ?? 0}
          icon={HeartHandshake}
          tone="sage"
        />
        <StatCard
          title="Administrators"
          value={countsByRole[ROLES.ADMIN] ?? 0}
          icon={ShieldCheck}
          tone="forest"
        />
      </div>

      {toast && (
        <div className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-800">
          <span>{toast}</span>
          <button
            type="button"
            onClick={() => setToast('')}
            className="text-xs font-semibold underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {error && <ErrorState title="Error" description={error} onRetry={loadUsers} />}

      <Card>
        <CardHeader className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Users className="h-5 w-5 text-sw-forest" />
              {businessesOnly ? 'Registered Businesses & Partners' : 'All Platform Users'}
            </CardTitle>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
                if (!e.target.value && searchParams.get('search')) {
                  setSearchParams({});
                }
              }}
              placeholder="Search name, email, business, ID..."
              leftIcon={<Search className="h-4 w-4" />}
              className="w-full sm:w-64"
            />
            <Select
              value={roleFilter}
              onChange={(e) => {
                setRoleFilter(e.target.value);
                setPage(1);
              }}
              className="w-full sm:w-48"
            >
              <option value="">All Roles</option>
              <option value={ROLES.BUSINESS_MANAGER}>Business Manager</option>
              <option value={ROLES.RECEIVING_BUSINESS}>Receiving Business</option>
              <option value={ROLES.RECOVERY_ORGANIZATION}>Recovery Org</option>
              <option value={ROLES.ADMIN}>Admin</option>
            </Select>
            <Select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              className="w-full sm:w-36"
            >
              <option value="">All Status</option>
              <option value="ACTIVE">Active</option>
              <option value="SUSPENDED">Suspended</option>
              <option value="PENDING">Pending</option>
            </Select>
          </div>
        </CardHeader>

        <CardContent>
          {loading ? (
            <TableSkeleton rows={6} cols={5} />
          ) : users.length === 0 ? (
            <EmptyState
              title="No matching accounts found"
              description="Try clearing your search or role filters."
            />
          ) : (
            <>
              <Table columns={columns} data={users} keyField="_id" />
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
        isOpen={Boolean(editingUser)}
        onClose={() => setEditingUser(null)}
        title="Edit User & Business Information"
      >
        <form onSubmit={handleSaveEdit} className="space-y-4">
          <Input
            label="Full Name"
            value={editForm.fullName}
            onChange={(e) => setEditForm((p) => ({ ...p, fullName: e.target.value }))}
            required
          />
          <Input
            label="Business / Organization Name"
            value={editForm.organizationName}
            onChange={(e) =>
              setEditForm((p) => ({ ...p, organizationName: e.target.value }))
            }
            required
          />
          <Input
            label="Contact Number"
            value={editForm.phone}
            onChange={(e) => setEditForm((p) => ({ ...p, phone: e.target.value }))}
          />
          <Input
            label="City / Service Location"
            value={editForm.city}
            onChange={(e) => setEditForm((p) => ({ ...p, city: e.target.value }))}
          />
          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setEditingUser(null)}
            >
              Cancel
            </Button>
            <Button type="submit" variant="primary" loading={saving}>
              Save Changes
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export default AdminUsersPage;

