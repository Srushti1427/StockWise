import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import Button from './Button';

/**
 * Responsive pagination bar.
 */
function Pagination({
  currentPage = 1,
  totalPages = 1,
  totalItems = 0,
  onPageChange,
}) {
  const { t } = useTranslation();

  if (totalPages <= 1 && totalItems === 0) return null;

  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between pt-2">
      <p className="text-xs sm:text-sm text-sw-muted">
        {t('common.pageOf', { current: currentPage, total: totalPages })}
        {totalItems > 0 && ` · ${t('common.itemsCount', { count: totalItems })}`}
      </p>

      <div className="flex items-center gap-2">
        <Button
          variant="outline"
          size="sm"
          disabled={currentPage <= 1}
          onClick={() => onPageChange?.(currentPage - 1)}
          leftIcon={<ChevronLeft className="h-4 w-4" />}
        >
          {t('common.previous')}
        </Button>
        <Button
          variant="outline"
          size="sm"
          disabled={currentPage >= totalPages}
          onClick={() => onPageChange?.(currentPage + 1)}
          rightIcon={<ChevronRight className="h-4 w-4" />}
        >
          {t('common.next')}
        </Button>
      </div>
    </div>
  );
}

export default Pagination;
