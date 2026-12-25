/**
 * Converts technical HTTP/network errors into clear, actionable messages for shop owners.
 */
export function getFriendlyErrorMessage(err, t, fallbackKey = 'common.somethingWentWrong') {
  if (!err) return t(fallbackKey);

  if (err.status === 0 || String(err.message || '').toLowerCase().includes('network error')) {
    return t('errors.network');
  }
  if (err.status === 401) {
    return t('errors.unauthorized');
  }
  if (err.status === 403) {
    return t('errors.forbidden');
  }
  if (err.status === 404) {
    return t('errors.notFound');
  }
  if (err.status === 409) {
    return err.message || t('errors.conflict');
  }
  if (err.status >= 500) {
    return t('errors.server');
  }

  return err.message || t(fallbackKey);
}

