/**
 * Shree Ram Motors — Standalone A4 PDF Design Preview Generator
 *
 * Generates printer-friendly, black-and-white A4 PDF previews for:
 *   1. Job Card
 *   2. Repair Estimate
 *   3. Regular Invoice (Non-GST Service Invoice)
 *   4. GST Invoice (Tax Invoice)
 *
 * Supports multi-page documents with repeated headers, table pagination
 * (table-header-group + break-inside: avoid), and CSS @page page numbers.
 *
 * Usage:
 *   node scripts/generate-pdf-previews.js
 */

const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const OUT_DIR = path.join(__dirname, '..', 'docs', 'pdf-previews');

function findBrowserExecutable() {
  const candidates = [
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  ];
  return candidates.find((p) => fs.existsSync(p));
}

const SRM_SHIELD_SVG = `
<svg viewBox="0 0 64 72" fill="none" xmlns="http://www.w3.org/2000/svg" width="40" height="45" aria-hidden="true">
  <path d="M32 4L6 14v20c0 17.5 11.1 29.8 26 34 14.9-4.2 26-16.5 26-34V14L32 4z" fill="#111111" stroke="#555555" stroke-width="3"/>
  <text x="32" y="43" text-anchor="middle" fill="#FFFFFF" font-size="18" font-weight="800" font-family="Arial, Helvetica, sans-serif">SRM</text>
</svg>`;

const SRM_WATERMARK_SVG = `
<svg viewBox="0 0 64 72" fill="none" xmlns="http://www.w3.org/2000/svg" width="310" height="350" aria-hidden="true">
  <path d="M32 4L6 14v20c0 17.5 11.1 29.8 26 34 14.9-4.2 26-16.5 26-34V14L32 4z" fill="#000000" stroke="#333333" stroke-width="3"/>
  <text x="32" y="43" text-anchor="middle" fill="#FFFFFF" font-size="18" font-weight="800" font-family="Arial, Helvetica, sans-serif">SRM</text>
</svg>`;

// Crisp black-and-white deterministic sample QR SVG for Estimate online approval preview
const SAMPLE_QR_SVG = (() => {
  const size = 21;
  const cell = 3;
  const rects = [];
  const isFinder = (r, c) =>
    (r < 7 && c < 7) || (r < 7 && c >= size - 7) || (r >= size - 7 && c < 7);
  const finderBit = (r, c) => {
    const lr = r < 7 ? r : r >= size - 7 ? r - (size - 7) : r;
    const lc = c < 7 ? c : c >= size - 7 ? c - (size - 7) : c;
    return (
      lr === 0 || lr === 6 || lc === 0 || lc === 6 ||
      (lr >= 2 && lr <= 4 && lc >= 2 && lc <= 4)
    );
  };
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      let on = false;
      if (isFinder(r, c)) {
        on = finderBit(r, c);
      } else if (r === 6 || c === 6) {
        on = (r + c) % 2 === 0;
      } else {
        on = ((r * 7 + c * 13 + r * c) % 3) === 0;
      }
      if (on) {
        rects.push(`<rect x="${c * cell}" y="${r * cell}" width="${cell}" height="${cell}" fill="#111111"/>`);
      }
    }
  }
  const px = size * cell;
  return `<svg viewBox="0 0 ${px} ${px}" width="68" height="68" xmlns="http://www.w3.org/2000/svg" aria-label="Sample Approval QR Code">${rects.join('')}</svg>`;
})();

function formatRs(paise) {
  const neg = paise < 0;
  const abs = Math.abs(paise) / 100;
  const str = abs.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return `${neg ? '-' : ''}₹${str}`;
}

function numberToIndianWords(num) {
  const ones = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine',
    'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
  const tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
  const twoDigits = (n) => (n < 20 ? ones[n] : `${tens[Math.floor(n / 10)]}${n % 10 ? ' ' + ones[n % 10] : ''}`);
  const threeDigits = (n) => {
    const h = Math.floor(n / 100);
    const r = n % 100;
    return `${h ? ones[h] + ' Hundred' + (r ? ' ' : '') : ''}${r ? twoDigits(r) : ''}`;
  };
  if (num === 0) return 'Zero';
  let n = Math.floor(Math.abs(num));
  const parts = [];
  const crore = Math.floor(n / 10000000); n %= 10000000;
  const lakh = Math.floor(n / 100000); n %= 100000;
  const thousand = Math.floor(n / 1000); n %= 1000;
  if (crore) parts.push(`${twoDigits(crore)} Crore`);
  if (lakh) parts.push(`${twoDigits(lakh)} Lakh`);
  if (thousand) parts.push(`${twoDigits(thousand)} Thousand`);
  if (n) parts.push(threeDigits(n));
  return parts.join(' ').trim();
}

function paiseToWords(paise) {
  const rupees = Math.floor(Math.abs(paise) / 100);
  const remPaise = Math.abs(paise) % 100;
  const rupeePart = `Rupees ${numberToIndianWords(rupees)}`;
  return remPaise ? `${rupeePart} and ${numberToIndianWords(remPaise)} Paise Only` : `${rupeePart} Only`;
}

const SAMPLE = {
  workshopName: 'SHREE RAM MOTORS',
  tagline: 'Multi-Brand Automotive Care, Diagnostics & Precision Repair',
  address: '24, Phaphamau, Prayagraj–Pratapgarh Road, Shantipuram, Prayagraj, UP - 211013',
  phones: '+91 94521 42157 / +91 98383 46562',
  email: 'contact@shreerammotors.in',
  hours: 'Mon–Thu, Sat–Sun: 10:00 AM – 06:30 PM',
  sampleGstin: '09AABCS1234F1Z5 (Sample Preview)',
  customerName: 'Rajesh Kumar Verma',
  customerPhone: '+91 98390 12345',
  customerAddress: 'Sector B, Shantipuram, Phaphamau, Prayagraj',
  vehicleReg: 'UP 70 EF 4412',
  vehicleModel: 'Maruti Suzuki Baleno Alpha (2022) · Petrol',
  odometerIn: '42,850 km',
  odometerOut: '42,856 km',
  nextServiceDue: '23 Jun 2027 or 52,850 km (whichever is earlier)',
  bay: 'Bay 2 (Two-Post Lift)',
  advisor: 'Karan Verma (Supervisor)',
  mechanic: 'Ramesh Yadav',
  date: '23 Dec 2026',
  validUntil: '30 Dec 2026',
  complaints: 'Engine oil service due at 40k km; front brake squeal on light braking; AC cooling weak in afternoon traffic.',
  diagnosis: 'Engine oil dark and overdue; front brake pads worn to 2mm with light rotor scoring; AC cabin filter clogged & refrigerant pressure low.',
  workPerformed: 'Drained & refilled 0W-20 synthetic oil, replaced oil/air/cabin filters, replaced front brake pads, cleaned caliper pins, topped up AC refrigerant and road tested 6 km.',
  parts: [
    { sku: 'OIL-0W20-4L', hsn: '2710', name: 'Synthetic Engine Oil 0W-20 (3.5 L)', qty: 1, rate: 245000 },
    { sku: 'FLT-OIL-MS', hsn: '8421', name: 'OEM-Grade Engine Oil Filter', qty: 1, rate: 28000 },
    { sku: 'FLT-AIR-MS', hsn: '8421', name: 'Engine Air Filter Element', qty: 1, rate: 42000 },
    { sku: 'BRK-PAD-FR', hsn: '8708', name: 'Front Disc Brake Pad Set', qty: 1, rate: 185000 },
    { sku: 'AC-GAS-R134', hsn: '2903', name: 'AC Refrigerant Top-Up & Leak Check', qty: 1, rate: 120000 },
  ],
  labour: [
    { sac: '998729', name: 'Periodic Maintenance & Multi-Point Inspection', hours: '2.0h', amount: 120000 },
    { sac: '998729', name: 'Front Brake Pad Replacement & Caliper Servicing', hours: '1.0h', amount: 65000 },
    { sac: '998729', name: 'AC Condenser Flush & Cabin Filter Fitting', hours: '—', amount: 45000 },
  ],
  discountPaise: 50000,
};

function computeTotals(includeGst) {
  const partsSubtotal = SAMPLE.parts.reduce((s, p) => s + p.qty * p.rate, 0);
  const labourSubtotal = SAMPLE.labour.reduce((s, l) => s + l.amount, 0);
  const subtotal = partsSubtotal + labourSubtotal;
  const taxable = subtotal - SAMPLE.discountPaise;
  const cgst = includeGst ? Math.round(taxable * 0.09) : 0;
  const sgst = includeGst ? Math.round(taxable * 0.09) : 0;
  const gstTotal = cgst + sgst;
  const grandTotal = taxable + gstTotal;
  return { partsSubtotal, labourSubtotal, subtotal, taxable, cgst, sgst, gstTotal, grandTotal };
}

function wrapA4Html({
  title,
  docLabel,
  docNumber,
  dateLabel,
  statusLabel,
  extraHeaderLine,
  includeOdometerOut = true,
  bodyHtml,
}) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>${title}</title>
<style>
  @page {
    size: A4;
    margin: 10mm 10mm 14mm 10mm;
    @bottom-left {
      content: "Shree Ram Motors · Shantipuram, Phaphamau, Prayagraj · Ph: +91 94521 42157";
      font-family: Arial, Helvetica, sans-serif;
      font-size: 8pt;
      color: #444444;
    }
    @bottom-right {
      content: "Page " counter(page) " of " counter(pages);
      font-family: Arial, Helvetica, sans-serif;
      font-size: 8pt;
      font-weight: 700;
      color: #222222;
    }
  }
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body {
    font-family: Arial, Helvetica, sans-serif;
    color: #111111;
    background: #ffffff;
    font-size: 11.5px;
    line-height: 1.44;
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
  }
  .watermark {
    position: fixed;
    top: 52%;
    left: 50%;
    transform: translate(-50%, -50%);
    opacity: 0.06;
    pointer-events: none;
    z-index: 0;
  }
  table.doc-shell {
    width: 100%;
    border-collapse: collapse;
    position: relative;
    z-index: 1;
    margin: 0;
  }
  table.doc-shell > thead.doc-repeat-header {
    display: table-header-group;
  }
  table.doc-shell > thead.doc-repeat-header > tr > th {
    border: none;
    background: transparent;
    padding: 0 0 8px 0;
    font-weight: normal;
    text-align: left;
  }
  table.doc-shell > tbody > tr > td.doc-body-cell {
    border: none;
    padding: 0;
  }
  .header-frame {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    border: 1.5px solid #111111;
    padding: 9px 11px;
    gap: 12px;
    background: #ffffff;
  }
  .brand-row { display: flex; align-items: flex-start; gap: 10px; }
  .brand-title { font-size: 16.5px; font-weight: 800; letter-spacing: 0.04em; color: #000000; }
  .brand-tag { font-size: 10px; color: #333333; margin-top: 1px; }
  .brand-meta { font-size: 10px; color: #222222; margin-top: 2px; }
  .doc-box {
    text-align: right;
    border: 1px solid #111111;
    padding: 6px 10px;
    min-width: 195px;
    background: #f4f4f5;
  }
  .doc-type { font-size: 13.5px; font-weight: 800; letter-spacing: 0.05em; text-transform: uppercase; }
  .doc-num { font-family: 'Courier New', monospace; font-size: 11.5px; font-weight: 700; margin-top: 2px; }
  .doc-date { font-size: 10px; color: #222222; margin-top: 2px; }

  .grid-2 {
    display: grid;
    grid-template-columns: 1fr 1fr;
    border: 1px solid #111111;
    margin-bottom: 8px;
    break-inside: avoid;
  }
  .grid-cell { padding: 7px 9px; font-size: 10.5px; }
  .grid-cell + .grid-cell { border-left: 1px solid #111111; }
  .cell-title {
    font-size: 9.5px;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.06em;
    border-bottom: 1px solid #cccccc;
    padding-bottom: 2px;
    margin-bottom: 4px;
  }
  .kv-line { margin-bottom: 2px; }

  .notes-box {
    border: 1px solid #111111;
    padding: 7px 9px;
    margin-bottom: 8px;
    font-size: 10.5px;
    break-inside: avoid;
  }
  .notes-box p + p { margin-top: 3px; }

  .checklist-grid {
    display: grid;
    grid-template-columns: 1fr 1.6fr;
    border: 1px solid #111111;
    margin-bottom: 8px;
    font-size: 10px;
    break-inside: avoid;
  }
  .checklist-cell { padding: 6px 9px; }
  .checklist-cell + .checklist-cell { border-left: 1px solid #111111; }

  .section-label {
    font-size: 10px;
    font-weight: 800;
    text-transform: uppercase;
    letter-spacing: 0.05em;
    background: #ececec;
    border: 1px solid #111111;
    border-bottom: none;
    padding: 4.5px 8px;
    break-after: avoid;
  }
  table.data-table {
    width: 100%;
    border-collapse: collapse;
    margin-bottom: 8px;
    font-size: 10.5px;
  }
  table.data-table thead { display: table-header-group; }
  table.data-table tr { break-inside: avoid; page-break-inside: avoid; }
  table.data-table th, table.data-table td {
    border: 1px solid #111111;
    padding: 4.5px 6.5px;
    vertical-align: top;
  }
  table.data-table th {
    background: #f5f5f5;
    font-weight: 700;
    text-align: left;
    font-size: 10px;
  }
  .num { text-align: right; font-variant-numeric: tabular-nums; white-space: nowrap; }
  .center { text-align: center; }

  .summary-wrap {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    gap: 10px;
    margin-bottom: 8px;
    break-inside: avoid;
  }
  .left-stack { flex: 1; display: flex; flex-direction: column; gap: 6px; }
  .info-box {
    border: 1px solid #111111;
    padding: 6px 8px;
    font-size: 9.8px;
    color: #111111;
  }
  .info-box ul { padding-left: 15px; margin-top: 3px; }
  .totals-table {
    width: 268px;
    border-collapse: collapse;
    font-size: 10.5px;
  }
  .totals-table td {
    border: 1px solid #111111;
    padding: 4px 7px;
  }
  .grand-row td {
    background: #ececec;
    font-weight: 800;
    font-size: 11.5px;
    border-top: 1.5px solid #111111;
  }

  .approval-box {
    border: 1px solid #111111;
    padding: 8px 10px;
    margin-bottom: 8px;
    font-size: 10.5px;
    background: #fafafa;
    break-inside: avoid;
  }
  .approval-flex {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 12px;
  }
  .qr-box {
    border: 1px solid #111111;
    background: #ffffff;
    padding: 4px;
    text-align: center;
    font-size: 8.5px;
    shrink: 0;
  }
  .sig-grid {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 18px;
    margin-top: 8px;
    break-inside: avoid;
  }
  .sig-box {
    border-top: 1px solid #111111;
    padding-top: 4px;
    font-size: 10px;
    text-align: center;
    margin-top: 26px;
  }
</style>
</head>
<body>
  <div class="watermark">${SRM_WATERMARK_SVG}</div>
  <table class="doc-shell">
    <thead class="doc-repeat-header">
      <tr>
        <th>
          <div class="header-frame">
            <div class="brand-row">
              ${SRM_SHIELD_SVG}
              <div>
                <div class="brand-title">${SAMPLE.workshopName}</div>
                <div class="brand-tag">${SAMPLE.tagline}</div>
                <div class="brand-meta">${SAMPLE.address}</div>
                <div class="brand-meta"><strong>Ph:</strong> ${SAMPLE.phones} &nbsp;|&nbsp; <strong>Email:</strong> ${SAMPLE.email}</div>
                <div class="brand-meta"><strong>Hours:</strong> ${SAMPLE.hours}</div>
                ${extraHeaderLine ? `<div class="brand-meta"><strong>${extraHeaderLine}</strong></div>` : ''}
              </div>
            </div>
            <div class="doc-box">
              <div class="doc-type">${docLabel}</div>
              <div class="doc-num">${docNumber}</div>
              <div class="doc-date">Date: ${dateLabel}</div>
              <div class="doc-date">Status: <strong>${statusLabel}</strong></div>
            </div>
          </div>
        </th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td class="doc-body-cell">
          <section class="grid-2">
            <div class="grid-cell">
              <div class="cell-title">Customer Details</div>
              <div class="kv-line"><strong>Name:</strong> ${SAMPLE.customerName}</div>
              <div class="kv-line"><strong>Mobile:</strong> ${SAMPLE.customerPhone}</div>
              <div class="kv-line"><strong>Address:</strong> ${SAMPLE.customerAddress}</div>
            </div>
            <div class="grid-cell">
              <div class="cell-title">Vehicle &amp; Service Details</div>
              <div class="kv-line"><strong>Registration:</strong> ${SAMPLE.vehicleReg}</div>
              <div class="kv-line"><strong>Model:</strong> ${SAMPLE.vehicleModel}</div>
              <div class="kv-line"><strong>Odometer:</strong> In ${SAMPLE.odometerIn}${includeOdometerOut ? ` &nbsp;|&nbsp; Out ${SAMPLE.odometerOut}` : ''}</div>
              <div class="kv-line"><strong>Bay / Advisor:</strong> ${SAMPLE.bay} · ${SAMPLE.advisor}</div>
            </div>
          </section>
          ${bodyHtml}
        </td>
      </tr>
    </tbody>
  </table>
</body>
</html>`;
}

function renderPartsTable(showHsn) {
  return `
    <div class="section-label">Spare Parts &amp; Consumables</div>
    <table class="data-table">
      <thead>
        <tr>
          <th class="center" style="width: 32px;">#</th>
          <th style="width: 96px;">Part No.</th>
          ${showHsn ? '<th class="center" style="width: 56px;">HSN</th>' : ''}
          <th>Description</th>
          <th class="num" style="width: 44px;">Qty</th>
          <th class="num" style="width: 84px;">Unit Rate</th>
          <th class="num" style="width: 92px;">Amount</th>
        </tr>
      </thead>
      <tbody>
        ${SAMPLE.parts
          .map(
            (p, i) => `
          <tr>
            <td class="center">${i + 1}</td>
            <td style="font-family: 'Courier New', monospace;">${p.sku}</td>
            ${showHsn ? `<td class="center">${p.hsn}</td>` : ''}
            <td>${p.name}</td>
            <td class="num">${p.qty}</td>
            <td class="num">${formatRs(p.rate)}</td>
            <td class="num"><strong>${formatRs(p.qty * p.rate)}</strong></td>
          </tr>`,
          )
          .join('')}
      </tbody>
    </table>`;
}

function renderLabourTable(showSac) {
  return `
    <div class="section-label">Labour &amp; Service Charges</div>
    <table class="data-table">
      <thead>
        <tr>
          <th class="center" style="width: 32px;">#</th>
          ${showSac ? '<th class="center" style="width: 66px;">SAC</th>' : ''}
          <th>Service / Labour Description</th>
          <th class="center" style="width: 60px;">Hours</th>
          <th class="num" style="width: 92px;">Amount</th>
        </tr>
      </thead>
      <tbody>
        ${SAMPLE.labour
          .map(
            (l, i) => `
          <tr>
            <td class="center">${i + 1}</td>
            ${showSac ? `<td class="center">${l.sac}</td>` : ''}
            <td>${l.name}</td>
            <td class="center">${l.hours}</td>
            <td class="num"><strong>${formatRs(l.amount)}</strong></td>
          </tr>`,
          )
          .join('')}
      </tbody>
    </table>`;
}

function buildJobCardHtml() {
  const t = computeTotals(false);
  return wrapA4Html({
    title: 'Job Card — Shree Ram Motors',
    docLabel: 'Workshop Job Card',
    docNumber: 'SRM-JC-2026-104',
    dateLabel: SAMPLE.date,
    statusLabel: 'QUALITY CHECK',
    includeOdometerOut: true,
    bodyHtml: `
      <div class="checklist-grid">
        <div class="checklist-cell">
          <div class="cell-title">Fuel Level &amp; Condition</div>
          <div class="kv-line"><strong>Fuel:</strong> [ ] E &nbsp; [ ] 1/4 &nbsp; [✓] 1/2 &nbsp; [ ] 3/4 &nbsp; [ ] F</div>
          <div class="kv-line"><strong>Body Condition:</strong> Minor rear bumper scuffs; tyres &amp; glass OK</div>
        </div>
        <div class="checklist-cell">
          <div class="cell-title">Vehicle Accessories Checklist (Check-In)</div>
          <div class="kv-line">[✓] Spare Wheel &nbsp;&nbsp; [✓] Jack &amp; Tool Kit &nbsp;&nbsp; [✓] Floor Mats</div>
          <div class="kv-line">[✓] First-Aid / Triangle &nbsp;&nbsp; [ ] Dashcam / SD &nbsp;&nbsp; [✓] Wheel Caps (4)</div>
        </div>
      </div>
      <div class="notes-box">
        <p><strong>Customer Complaints:</strong> ${SAMPLE.complaints}</p>
        <p><strong>Inspection &amp; Diagnosis:</strong> ${SAMPLE.diagnosis}</p>
        <p><strong>Work Performed (Technician: ${SAMPLE.mechanic}):</strong> ${SAMPLE.workPerformed}</p>
      </div>
      ${renderPartsTable(false)}
      ${renderLabourTable(false)}
      <div class="summary-wrap">
        <div class="left-stack">
          <div class="info-box">
            <strong>Next Service Due:</strong> ${SAMPLE.nextServiceDue}
          </div>
          <div class="info-box">
            <strong>Workshop Terms &amp; Check-In Declaration:</strong>
            <ul>
              <li>All repairs are carried out subject to customer estimate approval.</li>
              <li>Please remove personal valuables before vehicle check-in.</li>
              <li>Old replaced parts are available for inspection at delivery.</li>
            </ul>
          </div>
        </div>
        <table class="totals-table">
          <tr><td>Parts Subtotal</td><td class="num">${formatRs(t.partsSubtotal)}</td></tr>
          <tr><td>Labour Subtotal</td><td class="num">${formatRs(t.labourSubtotal)}</td></tr>
          <tr><td>Discount</td><td class="num">${formatRs(-SAMPLE.discountPaise)}</td></tr>
          <tr class="grand-row"><td>Estimated Net</td><td class="num">${formatRs(t.taxable)}</td></tr>
        </table>
      </div>
      <div class="sig-grid">
        <div class="sig-box">Customer Check-In &amp; Delivery Signature</div>
        <div class="sig-box">Supervisor / Technician Signature (${SAMPLE.advisor})</div>
      </div>`,
  });
}

function buildRepairEstimateHtml() {
  const t = computeTotals(true);
  return wrapA4Html({
    title: 'Repair Estimate — Shree Ram Motors',
    docLabel: 'Repair Estimate',
    docNumber: 'EST-SRM-JC-2026-104 (Rev 1)',
    dateLabel: `${SAMPLE.date} (Valid till ${SAMPLE.validUntil})`,
    statusLabel: 'AWAITING APPROVAL',
    includeOdometerOut: false,
    bodyHtml: `
      <div class="notes-box">
        <p><strong>Inspection Summary:</strong> ${SAMPLE.diagnosis}</p>
      </div>
      ${renderPartsTable(false)}
      ${renderLabourTable(false)}
      <div class="summary-wrap">
        <div class="left-stack">
          <div class="info-box">
            <strong>Estimated Total in Words:</strong> ${paiseToWords(t.grandTotal)}
          </div>
          <div class="info-box">
            <strong>Estimate Terms:</strong>
            <ul>
              <li>No additional work or spare part issuance begins without customer approval.</li>
              <li>Estimate valid for 7 days from issue date; prices subject to part availability.</li>
              <li>Applicable GST (18%) shown below per workshop tax configuration.</li>
            </ul>
          </div>
        </div>
        <table class="totals-table">
          <tr><td>Parts Subtotal</td><td class="num">${formatRs(t.partsSubtotal)}</td></tr>
          <tr><td>Labour Subtotal</td><td class="num">${formatRs(t.labourSubtotal)}</td></tr>
          <tr><td>Discount</td><td class="num">${formatRs(-SAMPLE.discountPaise)}</td></tr>
          <tr><td>Taxable Value</td><td class="num">${formatRs(t.taxable)}</td></tr>
          <tr><td>Applicable GST (18%)</td><td class="num">${formatRs(t.gstTotal)}</td></tr>
          <tr class="grand-row"><td>Estimated Total</td><td class="num">${formatRs(t.grandTotal)}</td></tr>
        </table>
      </div>
      <div class="approval-box">
        <div class="approval-flex">
          <div style="flex: 1;">
            <p><strong>Customer Approval Section:</strong></p>
            <p style="margin-top: 5px;">
              [ &nbsp; ] Approved &nbsp;&nbsp;&nbsp;&nbsp; [ &nbsp; ] Rejected / Revision Requested &nbsp;&nbsp;&nbsp;&nbsp; Date: _______________
            </p>
            <div class="sig-grid">
              <div class="sig-box">Customer Signature &amp; Approval</div>
              <div class="sig-box">Authorized Workshop Signatory</div>
            </div>
          </div>
          <div class="qr-box">
            ${SAMPLE_QR_SVG}
            <div style="margin-top: 2px; font-weight: 700;">Scan to Approve</div>
          </div>
        </div>
      </div>`,
  });
}

function buildRegularInvoiceHtml() {
  const t = computeTotals(false);
  return wrapA4Html({
    title: 'Service Invoice — Shree Ram Motors',
    docLabel: 'Service Invoice',
    docNumber: 'INV-2026-0142',
    dateLabel: SAMPLE.date,
    statusLabel: 'PAID',
    includeOdometerOut: true,
    bodyHtml: `
      ${renderPartsTable(false)}
      ${renderLabourTable(false)}
      <div class="summary-wrap">
        <div class="left-stack">
          <div class="info-box">
            <strong>Amount in Words:</strong> ${paiseToWords(t.grandTotal)}
          </div>
          <div class="info-box">
            <strong>Payment Details:</strong> Paid via <strong>UPI</strong> · Ref: <strong>UPI-6358910422</strong> · Paid on ${SAMPLE.date}<br/>
            <strong>Next Service Due:</strong> ${SAMPLE.nextServiceDue}
          </div>
          <div class="info-box">
            <strong>Terms &amp; Conditions:</strong>
            <ul>
              <li>Non-GST service invoice (GST not charged on this document).</li>
              <li>All work carried out per approved digital job card SRM-JC-2026-104.</li>
            </ul>
          </div>
        </div>
        <table class="totals-table">
          <tr><td>Parts Subtotal</td><td class="num">${formatRs(t.partsSubtotal)}</td></tr>
          <tr><td>Labour Subtotal</td><td class="num">${formatRs(t.labourSubtotal)}</td></tr>
          <tr><td>Discount</td><td class="num">${formatRs(-SAMPLE.discountPaise)}</td></tr>
          <tr class="grand-row"><td>Grand Total</td><td class="num">${formatRs(t.grandTotal)}</td></tr>
          <tr><td>Amount Paid</td><td class="num">${formatRs(t.grandTotal)}</td></tr>
          <tr><td>Balance Due</td><td class="num"><strong>₹0.00</strong></td></tr>
        </table>
      </div>
      <div class="sig-grid">
        <div class="sig-box">Customer Signature (Vehicle Received in Good Order)</div>
        <div class="sig-box">For Shree Ram Motors (Authorized Signatory)</div>
      </div>`,
  });
}

function buildGstInvoiceHtml() {
  const t = computeTotals(true);
  return wrapA4Html({
    title: 'Tax Invoice (GST) — Shree Ram Motors',
    docLabel: 'Tax Invoice',
    docNumber: 'TAX-2026-0143',
    dateLabel: SAMPLE.date,
    statusLabel: 'PAID',
    extraHeaderLine: `GSTIN: ${SAMPLE.sampleGstin}  |  Place of Supply: Uttar Pradesh (09)`,
    includeOdometerOut: true,
    bodyHtml: `
      ${renderPartsTable(true)}
      ${renderLabourTable(true)}
      <div class="summary-wrap">
        <div class="left-stack">
          <div class="info-box">
            <strong>Amount in Words:</strong> ${paiseToWords(t.grandTotal)}
          </div>
          <div class="info-box">
            <strong>Payment Details:</strong> Paid via <strong>UPI</strong> · Ref: <strong>UPI-6358910488</strong> · Paid on ${SAMPLE.date}<br/>
            <strong>Next Service Due:</strong> ${SAMPLE.nextServiceDue}
          </div>
          <div class="info-box">
            <strong>Tax Invoice Declaration &amp; Terms:</strong>
            <ul>
              <li>We declare that this tax invoice shows the actual price of goods/services and all particulars are true.</li>
              <li>Subject to Prayagraj, Uttar Pradesh jurisdiction.</li>
            </ul>
          </div>
        </div>
        <table class="totals-table">
          <tr><td>Parts Subtotal</td><td class="num">${formatRs(t.partsSubtotal)}</td></tr>
          <tr><td>Labour Subtotal</td><td class="num">${formatRs(t.labourSubtotal)}</td></tr>
          <tr><td>Discount</td><td class="num">${formatRs(-SAMPLE.discountPaise)}</td></tr>
          <tr><td>Taxable Value</td><td class="num">${formatRs(t.taxable)}</td></tr>
          <tr><td>CGST @ 9%</td><td class="num">${formatRs(t.cgst)}</td></tr>
          <tr><td>SGST @ 9%</td><td class="num">${formatRs(t.sgst)}</td></tr>
          <tr class="grand-row"><td>Grand Total (Incl. GST)</td><td class="num">${formatRs(t.grandTotal)}</td></tr>
          <tr><td>Amount Paid</td><td class="num">${formatRs(t.grandTotal)}</td></tr>
          <tr><td>Balance Due</td><td class="num"><strong>₹0.00</strong></td></tr>
        </table>
      </div>
      <div class="sig-grid">
        <div class="sig-box">Customer Signature (Vehicle Received in Good Order)</div>
        <div class="sig-box">For Shree Ram Motors (Authorized Signatory)</div>
      </div>`,
  });
}

function main() {
  const browser = findBrowserExecutable();
  if (!browser) {
    console.error('No headless Edge/Chrome binary found to render PDFs.');
    process.exit(1);
  }

  fs.mkdirSync(OUT_DIR, { recursive: true });
  const docs = [
    { slug: '01-job-card-preview', html: buildJobCardHtml() },
    { slug: '02-repair-estimate-preview', html: buildRepairEstimateHtml() },
    { slug: '03-regular-invoice-preview', html: buildRegularInvoiceHtml() },
    { slug: '04-gst-invoice-preview', html: buildGstInvoiceHtml() },
  ];

  for (const doc of docs) {
    const htmlPath = path.join(OUT_DIR, `${doc.slug}.html`);
    const pdfPath = path.join(OUT_DIR, `${doc.slug}.pdf`);
    fs.writeFileSync(htmlPath, doc.html, 'utf8');
    execFileSync(
      browser,
      [
        '--headless=new',
        '--disable-gpu',
        '--no-sandbox',
        '--no-pdf-header-footer',
        `--print-to-pdf=${pdfPath}`,
        `file:///${htmlPath.replace(/\\/g, '/')}`,
      ],
      { stdio: 'pipe' },
    );
    const size = fs.statSync(pdfPath).size;
    console.log(`Generated ${path.relative(path.join(__dirname, '..'), pdfPath)} (${size} bytes)`);
  }
}

main();
