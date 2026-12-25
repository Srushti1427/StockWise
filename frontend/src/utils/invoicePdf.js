import { formatINR } from './currency';
import { formatOwnerAddress } from './invoicePrint';

/**
 * Converts a JPEG data URL into a valid single-page PDF Blob without external libraries.
 */
function buildPdfFromJpegDataUrl(jpegDataUrl, pageWidthPt, pageHeightPt) {
  const base64 = jpegDataUrl.split(',')[1];
  const binaryString = atob(base64);
  const imgBytes = new Uint8Array(binaryString.length);
  for (let i = 0; i < binaryString.length; i += 1) {
    imgBytes[i] = binaryString.charCodeAt(i);
  }

  // Extract pixel dimensions from canvas proportions (rendered at 2x scale)
  const imgWidthPx = Math.round(pageWidthPt * 2);
  const imgHeightPx = Math.round(pageHeightPt * 2);

  const encoder = new TextEncoder();
  const chunks = [];
  const offsets = [];
  let byteLength = 0;

  const pushStr = (str) => {
    const bytes = encoder.encode(str);
    chunks.push(bytes);
    byteLength += bytes.length;
  };

  const pushBytes = (bytes) => {
    chunks.push(bytes);
    byteLength += bytes.length;
  };

  const markObj = (id) => {
    offsets[id] = byteLength;
    pushStr(`${id} 0 obj\n`);
  };

  pushStr('%PDF-1.4\n');

  markObj(1);
  pushStr('<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');

  markObj(2);
  pushStr('<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n');

  markObj(3);
  pushStr(
    `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageWidthPt} ${pageHeightPt}] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>\nendobj\n`
  );

  markObj(4);
  pushStr(
    `<< /Type /XObject /Subtype /Image /Width ${imgWidthPx} /Height ${imgHeightPx} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${imgBytes.length} >>\nstream\n`
  );
  pushBytes(imgBytes);
  pushStr('\nendstream\nendobj\n');

  const contentStream = `q\n${pageWidthPt} 0 0 ${pageHeightPt} 0 0 cm\n/Im0 Do\nQ\n`;
  markObj(5);
  pushStr(`<< /Length ${contentStream.length} >>\nstream\n${contentStream}endstream\nendobj\n`);

  const xrefOffset = byteLength;
  pushStr('xref\n0 6\n0000000000 65535 f \n');
  for (let i = 1; i <= 5; i += 1) {
    pushStr(`${String(offsets[i]).padStart(10, '0')} 00000 n \n`);
  }
  pushStr(
    `trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`
  );

  return new Blob(chunks, { type: 'application/pdf' });
}

/**
 * Renders a StockWise POS invoice onto a crisp offscreen canvas (supporting ₹)
 * and triggers a PDF file download.
 */
export async function downloadInvoicePdf(invoice) {
  if (!invoice) return;

  const shopName = invoice.owner?.organizationName || 'StockWise Shop';
  const shopAddress = formatOwnerAddress(invoice.owner?.address);
  const shopPhone =
    invoice.owner?.contactInfo?.phone || invoice.owner?.contactPhone || '';
  const billedDate = new Date(invoice.billedAt || invoice.createdAt).toLocaleString('en-IN');

  const items = invoice.items || [];
  const lineHeight = 28;
  const headerHeight = 185;
  const tableHeaderHeight = 32;
  const totalsHeight = 195;
  const pageWidthPt = 420;
  const pageHeightPt = Math.max(
    480,
    headerHeight + tableHeaderHeight + items.length * lineHeight + totalsHeight
  );

  const scale = 2;
  const canvas = document.createElement('canvas');
  canvas.width = pageWidthPt * scale;
  canvas.height = pageHeightPt * scale;
  const ctx = canvas.getContext('2d');
  ctx.scale(scale, scale);

  // White background
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, pageWidthPt, pageHeightPt);

  const pad = 24;
  let y = 32;

  // Header
  ctx.fillStyle = '#174A35';
  ctx.font = 'bold 18px sans-serif';
  ctx.fillText(shopName, pad, y);
  y += 18;

  ctx.fillStyle = '#718078';
  ctx.font = '10px sans-serif';
  ctx.fillText('Powered by StockWise POS', pad, y);
  if (shopAddress) {
    y += 14;
    ctx.fillText(shopAddress.slice(0, 62), pad, y);
  }
  if (shopPhone) {
    y += 14;
    ctx.fillText(`Phone: ${shopPhone}`, pad, y);
  }

  y += 18;
  ctx.strokeStyle = '#E3EBE5';
  ctx.beginPath();
  ctx.moveTo(pad, y);
  ctx.lineTo(pageWidthPt - pad, y);
  ctx.stroke();

  // Invoice meta
  y += 20;
  ctx.fillStyle = '#25352D';
  ctx.font = 'bold 12px sans-serif';
  ctx.fillText(`Invoice: ${invoice.invoiceNumber}`, pad, y);
  ctx.font = '10px sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(billedDate, pageWidthPt - pad, y);
  ctx.textAlign = 'left';

  if (invoice.customer?.name || invoice.customer?.mobile) {
    y += 16;
    const custParts = [
      invoice.customer?.name ? `Customer: ${invoice.customer.name}` : '',
      invoice.customer?.mobile ? `Mob: ${invoice.customer.mobile}` : '',
    ].filter(Boolean);
    ctx.fillStyle = '#25352D';
    ctx.fillText(custParts.join('  |  '), pad, y);
  }

  // Table header
  y += 22;
  ctx.fillStyle = '#F3F7F5';
  ctx.fillRect(pad, y - 14, pageWidthPt - pad * 2, 24);
  ctx.fillStyle = '#174A35';
  ctx.font = 'bold 10px sans-serif';
  ctx.fillText('Item (Code)', pad + 6, y);
  ctx.textAlign = 'right';
  ctx.fillText('Qty', 245, y);
  ctx.fillText('Rate', 312, y);
  ctx.fillText('Total', pageWidthPt - pad - 6, y);
  ctx.textAlign = 'left';

  y += 22;
  ctx.font = '10px sans-serif';
  for (const item of items) {
    ctx.fillStyle = '#25352D';
    const label = `${item.productName} (${item.productCode})`.slice(0, 34);
    ctx.fillText(label, pad + 6, y);
    ctx.textAlign = 'right';
    ctx.fillText(`${item.quantity} ${item.unit || ''}`, 245, y);
    ctx.fillText(formatINR(item.unitPrice), 312, y);
    ctx.fillText(formatINR(item.lineSubtotal), pageWidthPt - pad - 6, y);
    ctx.textAlign = 'left';
    y += lineHeight;
  }

  // Divider
  y += 4;
  ctx.strokeStyle = '#E3EBE5';
  ctx.beginPath();
  ctx.moveTo(pad, y);
  ctx.lineTo(pageWidthPt - pad, y);
  ctx.stroke();

  const drawSummaryRow = (label, val, bold = false) => {
    y += 18;
    ctx.fillStyle = bold ? '#174A35' : '#25352D';
    ctx.font = bold ? 'bold 13px sans-serif' : '10px sans-serif';
    ctx.fillText(label, pad + 6, y);
    ctx.textAlign = 'right';
    ctx.fillText(val, pageWidthPt - pad - 6, y);
    ctx.textAlign = 'left';
  };

  drawSummaryRow('Subtotal', formatINR(invoice.subtotal));
  if (Number(invoice.discountAmount) > 0) {
    drawSummaryRow('Discount', `-${formatINR(invoice.discountAmount)}`);
  }
  if (Number(invoice.taxRate) > 0 || Number(invoice.taxAmount) > 0) {
    drawSummaryRow(`Tax (${invoice.taxRate || 0}%)`, formatINR(invoice.taxAmount || 0));
  }
  drawSummaryRow('Total Payable', formatINR(invoice.totalAmount), true);

  y += 10;
  drawSummaryRow(`Payment Method`, String(invoice.paymentMethod || 'CASH'));
  drawSummaryRow(`Amount Received`, formatINR(invoice.amountReceived));
  if (invoice.paymentMethod === 'CASH') {
    drawSummaryRow(`Change Returned`, formatINR(invoice.changeAmount || 0));
  }

  y += 28;
  ctx.fillStyle = '#718078';
  ctx.font = '10px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Thank you for shopping with us!', pageWidthPt / 2, y);

  const jpegDataUrl = canvas.toDataURL('image/jpeg', 0.95);
  const blob = buildPdfFromJpegDataUrl(jpegDataUrl, pageWidthPt, pageHeightPt);
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${invoice.invoiceNumber || 'invoice'}.pdf`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

