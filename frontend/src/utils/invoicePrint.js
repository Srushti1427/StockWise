import { formatINR } from './currency';

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function formatOwnerAddress(address) {
  if (!address) return '';
  if (typeof address === 'string') return address.trim();
  if (typeof address === 'object') {
    return [
      address.street,
      address.city,
      address.state,
      address.postalCode,
      address.country,
    ]
      .filter((part) => typeof part === 'string' && part.trim())
      .join(', ');
  }
  return '';
}

/**
 * Prints a clean, standalone POS receipt using a hidden iframe
 * so the app sidebar, header, and modal chrome are never printed.
 */
export function printInvoice(invoice, t) {
  if (!invoice) return;

  const shopName = invoice.owner?.organizationName || 'StockWise Shop';
  const shopAddress = formatOwnerAddress(invoice.owner?.address);
  const shopPhone =
    invoice.owner?.contactInfo?.phone || invoice.owner?.contactPhone || '';
  const billedAt = new Date(invoice.billedAt || invoice.createdAt).toLocaleString('en-IN');

  const itemRows = (invoice.items || [])
    .map(
      (item) => `
        <tr>
          <td>
            <div class="item-name">${escapeHtml(item.productName)}</div>
            <div class="item-code">${escapeHtml(item.productCode)}</div>
          </td>
          <td class="right">${item.quantity} ${escapeHtml(item.unit || '')}</td>
          <td class="right">${escapeHtml(formatINR(item.unitPrice))}</td>
          <td class="right bold">${escapeHtml(formatINR(item.lineSubtotal))}</td>
        </tr>
      `
    )
    .join('');

  const discountRow =
    Number(invoice.discountAmount) > 0
      ? `<div class="sum-row"><span>${escapeHtml(t('pos.discountLabel'))}</span><span>-${escapeHtml(formatINR(invoice.discountAmount))}</span></div>`
      : '';

  const taxRow =
    Number(invoice.taxRate) > 0 || Number(invoice.taxAmount) > 0
      ? `<div class="sum-row"><span>${escapeHtml(t('pos.taxLabel'))} (${invoice.taxRate || 0}%)</span><span>${escapeHtml(formatINR(invoice.taxAmount || 0))}</span></div>`
      : '';

  const changeRow =
    invoice.paymentMethod === 'CASH'
      ? `<div class="sum-row"><span>${escapeHtml(t('pos.changeReturned'))}</span><span class="bold">${escapeHtml(formatINR(invoice.changeAmount || 0))}</span></div>`
      : '';

  const html = `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(invoice.invoiceNumber || 'Invoice')}</title>
  <style>
    @page { margin: 12mm; }
    * { box-sizing: border-box; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      color: #25352D;
      margin: 0;
      padding: 0;
      font-size: 12px;
      line-height: 1.45;
    }
    .receipt { max-width: 380px; margin: 0 auto; }
    .header { text-align: center; border-bottom: 1px dashed #CBD5CE; padding-bottom: 10px; margin-bottom: 10px; }
    .shop-name { font-size: 18px; font-weight: 800; color: #174A35; margin: 0; }
    .muted { color: #64746B; font-size: 11px; margin: 2px 0 0; }
    .meta { display: flex; justify-content: space-between; gap: 8px; margin-bottom: 6px; font-size: 11px; }
    .meta strong { color: #174A35; font-size: 12px; }
    .customer { font-size: 11px; margin-bottom: 10px; }
    table { width: 100%; border-collapse: collapse; border-top: 1px solid #D5E0D8; border-bottom: 1px solid #D5E0D8; margin-bottom: 10px; }
    th { text-align: left; font-size: 11px; color: #64746B; padding: 6px 4px; border-bottom: 1px solid #E3EBE5; }
    td { padding: 6px 4px; border-bottom: 1px solid #F1F5F2; vertical-align: top; }
    tr:last-child td { border-bottom: none; }
    .right { text-align: right; white-space: nowrap; }
    .bold { font-weight: 700; }
    .item-name { font-weight: 600; }
    .item-code { font-size: 10px; color: #64746B; }
    .summary { margin-bottom: 10px; }
    .sum-row { display: flex; justify-content: space-between; padding: 2px 0; }
    .total-row { display: flex; justify-content: space-between; border-top: 1px solid #CBD5CE; margin-top: 6px; padding-top: 6px; font-size: 15px; font-weight: 800; color: #174A35; }
    .payment-box { background: #F3F7F5; border-radius: 6px; padding: 8px 10px; font-size: 11px; }
    .footer { text-align: center; margin-top: 14px; font-size: 11px; color: #64746B; }
  </style>
</head>
<body>
  <div class="receipt">
    <div class="header">
      <h1 class="shop-name">${escapeHtml(shopName)}</h1>
      <p class="muted">StockWise POS</p>
      ${shopAddress ? `<p class="muted">${escapeHtml(shopAddress)}</p>` : ''}
      ${shopPhone ? `<p class="muted">${escapeHtml(shopPhone)}</p>` : ''}
    </div>
    <div class="meta">
      <div><span class="muted">${escapeHtml(t('pos.invoiceNumber'))}:</span><br/><strong>${escapeHtml(invoice.invoiceNumber)}</strong></div>
      <div class="right"><span class="muted">${escapeHtml(t('pos.invoiceDate'))}:</span><br/>${escapeHtml(billedAt)}</div>
    </div>
    <div class="customer">
      <span class="muted">${escapeHtml(t('pos.customerLabel'))}:</span>
      ${escapeHtml(invoice.customer?.name || t('pos.walkIn'))}${invoice.customer?.mobile ? ` · ${escapeHtml(invoice.customer.mobile)}` : ''}
    </div>
    <table>
      <thead>
        <tr>
          <th>${escapeHtml(t('pos.itemCol'))}</th>
          <th class="right">${escapeHtml(t('pos.qtyCol'))}</th>
          <th class="right">${escapeHtml(t('pos.rateCol'))}</th>
          <th class="right">${escapeHtml(t('pos.amountCol'))}</th>
        </tr>
      </thead>
      <tbody>${itemRows}</tbody>
    </table>
    <div class="summary">
      <div class="sum-row"><span>${escapeHtml(t('pos.subtotalLabel'))}</span><span>${escapeHtml(formatINR(invoice.subtotal))}</span></div>
      ${discountRow}
      ${taxRow}
      <div class="total-row"><span>${escapeHtml(t('pos.payableTotal'))}</span><span>${escapeHtml(formatINR(invoice.totalAmount))}</span></div>
    </div>
    <div class="payment-box">
      <div class="sum-row"><span>${escapeHtml(t('pos.paymentSection'))}</span><span class="bold">${escapeHtml(invoice.paymentMethod)}</span></div>
      <div class="sum-row"><span>${escapeHtml(t('pos.amountReceived'))}</span><span class="bold">${escapeHtml(formatINR(invoice.amountReceived))}</span></div>
      ${changeRow}
    </div>
    <div class="footer">Thank you for shopping with us!</div>
  </div>
</body>
</html>`;

  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  document.body.appendChild(iframe);

  const doc = iframe.contentWindow?.document;
  if (!doc) {
    document.body.removeChild(iframe);
    window.print();
    return;
  }

  doc.open();
  doc.write(html);
  doc.close();

  iframe.contentWindow.focus();
  setTimeout(() => {
    iframe.contentWindow.print();
    setTimeout(() => {
      if (document.body.contains(iframe)) {
        document.body.removeChild(iframe);
      }
    }, 500);
  }, 150);
}

