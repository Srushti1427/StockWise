import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowLeft } from 'lucide-react';
import { Button, Card, CardContent } from '../components/ui';

/**
 * Fallback 404 page for unmatched client-side routes.
 */
function NotFoundPage() {
  const { t } = useTranslation();

  return (
    <div className="flex min-h-[60vh] items-center justify-center">
      <Card className="w-full max-w-md text-center">
        <CardContent className="space-y-4 py-8">
          <p className="text-xs font-semibold uppercase tracking-wider text-sw-forest">
            {t('notFound.code')}
          </p>
          <h1 className="text-2xl font-bold text-sw-charcoal">
            {t('notFound.title')}
          </h1>
          <p className="text-sm text-sw-muted">
            {t('notFound.message')}
          </p>
          <div className="pt-2">
            <Link to="/">
              <Button leftIcon={<ArrowLeft className="h-4 w-4" />}>
                {t('notFound.returnBtn')}
              </Button>
            </Link>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

export default NotFoundPage;
