import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, ShieldAlert } from 'lucide-react';
import { Badge, Button, Card, CardContent } from '../components/ui';
import { useAuth } from '../hooks/useAuth';

/**
 * 403 Unauthorized access page when a user lacks the required role.
 */
function UnauthorizedPage() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const roleLabel = user?.role
    ? t(`roles.${user.role}.label`, { defaultValue: user.role })
    : '';

  return (
    <div className="flex min-h-[65vh] items-center justify-center p-4">
      <Card className="w-full max-w-md text-center">
        <CardContent className="space-y-4 py-8">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-sw-danger/12 text-sw-danger">
            <ShieldAlert className="h-6 w-6" />
          </div>
          <Badge variant="high">{t('unauthorized.badge')}</Badge>
          <h1 className="text-2xl font-bold text-sw-charcoal">
            {t('unauthorized.title')}
          </h1>
          <p className="text-sm text-sw-muted">
            {t('unauthorized.message', { role: roleLabel })}
          </p>
          <div className="pt-2">
            <Link to="/">
              <Button leftIcon={<ArrowLeft className="h-4 w-4" />}>
                {t('unauthorized.returnBtn')}
              </Button>
            </Link>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

export default UnauthorizedPage;
