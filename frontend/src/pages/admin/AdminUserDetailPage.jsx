import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowLeftRight,
  Building2,
  Clock,
  FileText,
  Mail,
  MapPin,
  Package,
  Phone,
  ReceiptIndianRupee,
} from 'lucide-react';
import {
  Badge,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  EmptyState,
  ErrorState,
  StatCardSkeleton,
} from '../../components/ui';
import { fetchAdminUserDetail } from '../../services/adminService';
import { formatINR } from '../../utils/currency';
import { getRoleMeta } from '../../utils/roles';

function AdminUserDetailPage() {
  const { id } = useParams();
  const [detail, setDetail] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadDetail = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const response = await fetchAdminUserDetail(id);
      setDetail(response.data);
    } catch (err) {
      setError(err.message || 'Unable to load user profile.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadDetail();
  }, [loadDetail]);

  if (loading) {
    return (
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <StatCardSkeleton key={i} />
        ))}
      </div>
    );
  }

  if (error) {
    return <ErrorState title="Profile unavailable" description={error} onRetry={loadDetail} />;
  }

  const profile = detail?.user;
  const activity = detail?.activity || {};
  const roleMeta = getRoleMeta(profile?.role);

  return (
    <div className="space-y-6">
      <div>
        <Link
          to="/admin/users"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-sw-forest hover:underline"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Users
        </Link>
      </div>

      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="text-xl">{profile?.fullName}</CardTitle>
            <p className="text-sm text-sw-muted">{profile?.organizationName}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="forest">{roleMeta.label}</Badge>
            <Badge variant={profile?.status === 'ACTIVE' ? 'success' : 'danger'}>
              {profile?.status}
            </Badge>
          </div>
        </CardHeader>
        <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4 text-sm">
          <div className="flex items-center gap-2 text-sw-charcoal">
            <Mail className="h-4 w-4 text-sw-forest" />
            <span className="truncate">{profile?.email}</span>
          </div>
          <div className="flex items-center gap-2 text-sw-charcoal">
            <Phone className="h-4 w-4 text-sw-forest" />
            <span>{profile?.contactInfo?.phone || 'Not provided'}</span>
          </div>
          <div className="flex items-center gap-2 text-sw-charcoal">
            <MapPin className="h-4 w-4 text-sw-forest" />
            <span className="truncate">
              {[profile?.address?.city, profile?.address?.state]
                .filter(Boolean)
                .join(', ') || 'Not provided'}
            </span>
          </div>
          <div className="flex items-center gap-2 text-sw-charcoal">
            <Clock className="h-4 w-4 text-sw-forest" />
            <span>
              Last login:{' '}
              {profile?.lastLoginAt
                ? new Date(profile.lastLoginAt).toLocaleString('en-IN')
                : 'Never'}
            </span>
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Package className="h-4 w-4 text-sw-forest" />
              Recent Products ({activity.products?.length || 0})
            </CardTitle>
          </CardHeader>
          <CardContent>
            {activity.products?.length ? (
              <div className="space-y-2">
                {activity.products.map((p) => (
                  <div
                    key={p._id}
                    className="flex items-center justify-between rounded-xl border border-sw-border px-3 py-2 text-sm"
                  >
                    <div>
                      <p className="font-medium text-sw-charcoal">{p.name}</p>
                      <p className="text-xs text-sw-muted">
                        {p.sku} · {p.category}
                      </p>
                    </div>
                    <Badge variant={p.isActive ? 'success' : 'neutral'}>
                      {p.isActive ? 'Active' : 'Archived'}
                    </Badge>
                  </div>
                ))}
              </div>
            ) : (
              <EmptyState title="No products" description="No products registered by this user." />
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <ReceiptIndianRupee className="h-4 w-4 text-sw-forest" />
              Recent Sales ({activity.sales?.length || 0})
            </CardTitle>
          </CardHeader>
          <CardContent>
            {activity.sales?.length ? (
              <div className="space-y-2">
                {activity.sales.map((s) => (
                  <div
                    key={s._id}
                    className="flex items-center justify-between rounded-xl border border-sw-border px-3 py-2 text-sm"
                  >
                    <div>
                      <p className="font-medium text-sw-charcoal">
                        {s.product?.name || 'Product'} × {s.quantitySold}
                      </p>
                      <p className="text-xs text-sw-muted">
                        {new Date(s.saleDate || s.createdAt).toLocaleDateString('en-IN')}
                      </p>
                    </div>
                    <span className="font-semibold text-sw-forest">
                      {formatINR(s.totalAmount)}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <EmptyState title="No sales" description="No sales recorded by this user." />
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <FileText className="h-4 w-4 text-sw-forest" />
              Recent Invoices ({activity.invoices?.length || 0})
            </CardTitle>
          </CardHeader>
          <CardContent>
            {activity.invoices?.length ? (
              <div className="space-y-2">
                {activity.invoices.map((inv) => (
                  <div
                    key={inv._id}
                    className="flex items-center justify-between rounded-xl border border-sw-border px-3 py-2 text-sm"
                  >
                    <div>
                      <p className="font-medium text-sw-charcoal">{inv.invoiceNumber}</p>
                      <p className="text-xs text-sw-muted">
                        {inv.paymentMethod} ·{' '}
                        {new Date(inv.createdAt).toLocaleDateString('en-IN')}
                      </p>
                    </div>
                    <span className="font-semibold text-sw-forest">
                      {formatINR(inv.totalAmount)}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <EmptyState title="No invoices" description="No POS invoices generated yet." />
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <ArrowLeftRight className="h-4 w-4 text-sw-forest" />
              Transfer Activity ({activity.transfers?.length || 0})
            </CardTitle>
          </CardHeader>
          <CardContent>
            {activity.transfers?.length ? (
              <div className="space-y-2">
                {activity.transfers.map((tr) => (
                  <div
                    key={tr._id}
                    className="flex items-center justify-between rounded-xl border border-sw-border px-3 py-2 text-sm"
                  >
                    <div>
                      <p className="font-medium text-sw-charcoal">
                        {tr.product?.name || 'Transfer'} ({tr.requestedQuantity} units)
                      </p>
                      <p className="text-xs text-sw-muted">
                        <Building2 className="mr-1 inline h-3 w-3" />
                        {tr.seller?.organizationName} → {tr.requester?.organizationName}
                      </p>
                    </div>
                    <Badge
                      variant={
                        tr.status === 'COMPLETED'
                          ? 'success'
                          : tr.status === 'PENDING'
                            ? 'warning'
                            : 'neutral'
                      }
                    >
                      {tr.status}
                    </Badge>
                  </div>
                ))}
              </div>
            ) : (
              <EmptyState title="No transfers" description="No transfer requests yet." />
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

export default AdminUserDetailPage;

