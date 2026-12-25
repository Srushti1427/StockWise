import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { AlertCircle, ArrowLeft, Lock, Mail, ShieldCheck } from 'lucide-react';
import StockWiseLogo from '../../components/brand/StockWiseLogo';
import { Button, Card, CardContent, Input, PasswordInput } from '../../components/ui';
import { useAuth } from '../../hooks/useAuth';
import { ROLES } from '../../utils/roles';

/**
 * Dedicated Administrator Login page (/admin/login).
 * Public registration is disabled for ADMIN accounts.
 */
function AdminLoginPage() {
  const { adminLogin, isAuthenticated, user } = useAuth();
  const navigate = useNavigate();

  const [form, setForm] = useState({ email: '', password: '' });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  if (isAuthenticated) {
    if (user?.role === ROLES.ADMIN) {
      return <Navigate to="/admin" replace />;
    }
    return <Navigate to="/unauthorized" replace />;
  }

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');

    if (!form.email.trim() || !form.password) {
      setError('Please enter your administrator email and password.');
      return;
    }

    setSubmitting(true);
    try {
      await adminLogin({
        email: form.email.trim(),
        password: form.password,
      });
      navigate('/admin', { replace: true });
    } catch (err) {
      setError(
        err.message || 'Invalid administrator credentials or insufficient permissions.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-sw-bg flex flex-col justify-center px-4 py-10 sm:px-6">
      <div className="mx-auto w-full max-w-md space-y-6">
        <div className="flex flex-col items-center text-center">
          <Link to="/" className="mb-3 inline-flex items-center">
            <StockWiseLogo size="lg" variant="light" />
          </Link>
          <div className="inline-flex items-center gap-1.5 rounded-full bg-sw-forest px-3 py-1 text-xs font-semibold text-white shadow-sm">
            <ShieldCheck className="h-3.5 w-3.5 text-[#D5FF58]" />
            Platform Administration
          </div>
          <h1 className="mt-3 text-2xl font-bold text-sw-charcoal">
            Admin Console Sign In
          </h1>
          <p className="mt-1 text-sm text-sw-muted">
            Restricted access for authorized StockWise administrators only.
          </p>
        </div>

        <Card className="border-sw-border shadow-card">
          <CardContent className="p-6">
            {error ? (
              <div
                role="alert"
                className="mb-4 flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            ) : null}

            <form onSubmit={handleSubmit} className="space-y-4">
              <Input
                label="Administrator Email"
                type="email"
                autoComplete="username"
                placeholder="admin@stockwise.in"
                value={form.email}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, email: e.target.value }))
                }
                leftIcon={<Mail className="h-4 w-4" />}
                required
              />

              <PasswordInput
                label="Password"
                autoComplete="current-password"
                placeholder="Enter administrator password"
                value={form.password}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, password: e.target.value }))
                }
                leftIcon={<Lock className="h-4 w-4" />}
                required
              />

              <Button
                type="submit"
                variant="primary"
                fullWidth
                loading={submitting}
                leftIcon={<ShieldCheck className="h-4 w-4" />}
              >
                Sign In to Admin Panel
              </Button>
            </form>

            <div className="mt-6 flex items-center justify-between border-t border-sw-border pt-4 text-xs text-sw-muted">
              <Link
                to="/login"
                className="inline-flex items-center gap-1.5 font-semibold text-sw-forest hover:underline"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Standard User Login
              </Link>
              <span>Public signup disabled</span>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

export default AdminLoginPage;

