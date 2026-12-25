import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { Download, Printer, Receipt, X } from 'lucide-react';
import { Badge, Button } from '../ui';
import { formatINR } from '../../utils/currency';
import { downloadInvoicePdf } from '../../utils/invoicePdf';
import { formatOwnerAddress, printInvoice } from '../../utils/invoicePrint';

/**
 * Printable & PDF-exportable POS Customer Invoice Modal.
 */
function InvoiceModal({ invoice, isOpen, onClose, onNewBill }) {
  const { t } = useTranslation();

  useEffect(() => {
    if (!isOpen) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        onClose?.();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen || !invoice) return null;

  const shopName = invoice.owner?.organizationName || 'StockWise Shop';
  const shopAddress = formatOwnerAddress(invoice.owner?.address);
  const shopPhone =
    invoice.owner?.contactInfo?.phone || invoice.owner?.contactPhone || '';
  const billedAt = new Date(invoice.billedAt || invoice.createdAt).toLocaleString('en-IN');

  const handlePrint = () => {
    printInvoice(invoice, t);
  };

  const handleDownloadPdf = async () => {
    await downloadInvoicePdf(invoice);
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-sw-charcoal/50 p-3 sm:p-4 print:static print:bg-white print:p-0"
      role="dialog"
      aria-modal="true"
      aria-label={t('pos.invoiceTitle')}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
    >
      <div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-sw-border bg-white shadow-xl print:max-h-none print:max-w-none print:overflow-visible print:rounded-none print:border-0 print:shadow-none">
        {/* Modal Action Bar (hidden when printing) */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-sw-border px-5 py-3.5 print:hidden">
          <div className="flex items-center gap-2">
            <Receipt className="h-5 w-5 text-sw-forest" />
            <h2 className="text-base font-bold text-sw-charcoal">
              {t('pos.invoiceTitle')}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('common.closeModal')}
            className="flex h-9 w-9 items-center justify-center rounded-xl text-sw-muted hover:bg-sw-bg hover:text-sw-charcoal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Receipt Body */}
        <div className="space-y-4 p-5 sm:p-6 text-sm text-sw-charcoal">
          <div className="border-b border-dashed border-sw-border pb-4 text-center">
            <h3 className="text-lg font-extrabold text-sw-forest">{shopName}</h3>
            <p className="text-xs text-sw-muted">StockWise POS</p>
            {shopAddress && <p className="mt-1 text-xs text-sw-muted">{shopAddress}</p>}
            {shopPhone && <p className="text-xs text-sw-muted">{shopPhone}</p>}
          </div>

          <div className="grid grid-cols-2 gap-2 text-xs sm:text-sm">
            <div>
              <p className="text-sw-muted">{t('pos.invoiceNumber')}</p>
              <p className="font-bold text-sw-forest">{invoice.invoiceNumber}</p>
            </div>
            <div className="text-right">
              <p className="text-sw-muted">{t('pos.invoiceDate')}</p>
              <p className="font-medium">{billedAt}</p>
            </div>
            <div className="col-span-2 pt-1">
              <span className="text-sw-muted">{t('pos.customerLabel')}: </span>
              <span className="font-medium">
                {invoice.customer?.name || t('pos.walkIn')}
                {invoice.customer?.mobile ? ` · ${invoice.customer.mobile}` : ''}
              </span>
            </div>
          </div>

          <div className="overflow-x-auto border-y border-sw-border py-2">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead>
                <tr className="border-b border-sw-border/70 text-sw-muted">
                  <th className="py-1.5 pr-2 font-semibold">{t('pos.itemCol')}</th>
                  <th className="py-1.5 px-2 text-right font-semibold">{t('pos.qtyCol')}</th>
                  <th className="py-1.5 px-2 text-right font-semibold">{t('pos.rateCol')}</th>
                  <th className="py-1.5 pl-2 text-right font-semibold">{t('pos.amountCol')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-sw-border/50">
                {(invoice.items || []).map((item, idx) => (
                  <tr key={`${item.product}-${idx}`}>
                    <td className="py-2 pr-2">
                      <p className="font-semibold text-sw-charcoal">{item.productName}</p>
                      <p className="text-[11px] text-sw-muted">{item.productCode}</p>
                    </td>
                    <td className="py-2 px-2 text-right whitespace-nowrap">
                      {item.quantity} {item.unit}
                    </td>
                    <td className="py-2 px-2 text-right whitespace-nowrap">
                      {formatINR(item.unitPrice)}
                    </td>
                    <td className="py-2 pl-2 text-right font-semibold whitespace-nowrap">
                      {formatINR(item.lineSubtotal)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="space-y-1.5 text-sm">
            <div className="flex justify-between">
              <span className="text-sw-muted">{t('pos.subtotalLabel')}</span>
              <span>{formatINR(invoice.subtotal)}</span>
            </div>
            {Number(invoice.discountAmount) > 0 && (
              <div className="flex justify-between text-sw-forest">
                <span>{t('pos.discountLabel')}</span>
                <span>-{formatINR(invoice.discountAmount)}</span>
              </div>
            )}
            {(Number(invoice.taxRate) > 0 || Number(invoice.taxAmount) > 0) && (
              <div className="flex justify-between">
                <span className="text-sw-muted">
                  {t('pos.taxLabel')} ({invoice.taxRate || 0}%)
                </span>
                <span>{formatINR(invoice.taxAmount || 0)}</span>
              </div>
            )}
            <div className="flex justify-between border-t border-sw-border pt-2 text-base font-extrabold text-sw-forest">
              <span>{t('pos.payableTotal')}</span>
              <span>{formatINR(invoice.totalAmount)}</span>
            </div>
          </div>

          <div className="rounded-xl bg-sw-bg px-3.5 py-2.5 text-xs sm:text-sm space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-sw-muted">{t('pos.paymentSection')}</span>
              <Badge variant="mint">{invoice.paymentMethod}</Badge>
            </div>
            <div className="flex justify-between">
              <span className="text-sw-muted">{t('pos.amountReceived')}</span>
              <span className="font-semibold">{formatINR(invoice.amountReceived)}</span>
            </div>
            {invoice.paymentMethod === 'CASH' && (
              <div className="flex justify-between">
                <span className="text-sw-muted">{t('pos.changeReturned')}</span>
                <span className="font-semibold text-sw-forest">
                  {formatINR(invoice.changeAmount || 0)}
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Footer Actions (hidden when printing) */}
        <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-sw-border px-5 py-3.5 print:hidden">
          {onNewBill && (
            <Button variant="ghost" onClick={onNewBill}>
              {t('pos.newBill')}
            </Button>
          )}
          <Button
            variant="outline"
            leftIcon={<Download className="h-4 w-4" />}
            onClick={handleDownloadPdf}
          >
            {t('pos.downloadPdf')}
          </Button>
          <Button
            variant="primary"
            leftIcon={<Printer className="h-4 w-4" />}
            onClick={handlePrint}
          >
            {t('pos.printInvoice')}
          </Button>
        </div>
      </div>
    </div>,
    document.body
  );
}

export default InvoiceModal;
