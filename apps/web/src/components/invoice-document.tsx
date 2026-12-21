'use client';

import { useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { SrmLogoHorizontal, SrmShieldWatermark } from '@/components/brand/srm-brand';
import type { WorkshopInvoiceDto } from '@/lib/domain-types';
import { invoiceBalance, netInvoiceAmount } from '@/lib/invoice-balance';
import { formatPaise } from '@/lib/utils';

function InvoiceSheet({ invoice }: { invoice: WorkshopInvoiceDto }) {
  const paid = invoice.paidAmountPaise || 0;
  const draft = invoice.status === 'DRAFT';
  return <article className="invoice-sheet relative overflow-hidden" style={{ background: 'white', color: 'black', font: '14px Arial, sans-serif', padding: 16 }}>
    <div className="pointer-events-none absolute inset-0 flex items-center justify-center opacity-[0.06]">
      <SrmShieldWatermark className="h-56 w-48 grayscale" />
    </div>
    <div className="relative mb-2">
      <SrmLogoHorizontal className="grayscale" />
    </div>
    <h2 style={{ fontSize: 22, fontWeight: 700 }}>{invoice.workshopName || 'Shree Ram Motors'}</h2>
    <p>{invoice.workshopAddress}</p>
    {invoice.gstin && <p>GSTIN {invoice.gstin}</p>}
    <h3 style={{ fontSize: 18, fontWeight: 700, marginTop: 18 }}>
      {draft ? 'Draft · Not a tax invoice' : invoice.gstin && invoice.gstEnabled ? 'Tax invoice' : 'Service invoice'}
    </h3>
    <p>{invoice.invoiceNumber} · {invoice.issueDate}</p>
    {(invoice as { gstPricingMode?: string; gstExemptionReason?: string }).gstPricingMode && (
      <p style={{ fontSize: 12 }}>
        GST Mode: {(invoice as { gstPricingMode?: string }).gstPricingMode}
        {(invoice as { gstExemptionReason?: string }).gstExemptionReason
          ? ` (${(invoice as { gstExemptionReason?: string }).gstExemptionReason})`
          : ''}
      </p>
    )}
    <p>{invoice.saleSource === 'counter' ? 'Counter sale' : 'Job card ' + invoice.jobCardNumber}</p>
    <p>{invoice.customerName}{invoice.saleSource === 'counter' ? '' : ' · ' + invoice.registrationNumber + ' · ' + invoice.carModel}</p>
    <table style={{ borderCollapse: 'collapse', width: '100%', marginTop: 16 }}>
      <thead><tr>
        <th scope="col" style={{ textAlign: 'left', borderBottom: '1px solid black' }}>Description</th>
        <th scope="col" style={{ textAlign: 'right', borderBottom: '1px solid black' }}>Qty / hours</th>
        <th scope="col" style={{ textAlign: 'right', borderBottom: '1px solid black' }}>Amount</th>
      </tr></thead>
      <tbody>{invoice.items?.map((item, index) => <tr key={index}>
        <td style={{ padding: '6px 6px 6px 0', overflowWrap: 'anywhere' }}>
          {item.description}{item.customerSupplied ? ' (customer supplied)' : item.isLabor ? ' (labour)' : ''}
        </td>
        <td style={{ textAlign: 'right' }}>{item.hours || item.quantity}</td>
        <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>{formatPaise(item.unitPricePaise * item.quantity)}</td>
      </tr>)}</tbody>
    </table>
    <dl style={{ marginTop: 14, lineHeight: 1.6 }}>
      {[
        ['Subtotal', invoice.subtotalPaise],
        ['Discount', -invoice.discountPaise],
        [invoice.gstRatePercent === undefined ? 'GST' : 'GST (' + invoice.gstRatePercent + '%)', invoice.gstPaise],
        ['Total', invoice.totalAmountPaise],
        ...(invoice.creditAmountPaise ? [
          ['Return credits', -invoice.creditAmountPaise], ['Net total', netInvoiceAmount(invoice)],
        ] : []),
        ['Paid', paid], ['Balance due', invoiceBalance(invoice)],
      ].map(([label, value]) => <div key={label} style={{ display: 'flex', justifyContent: 'space-between', gap: 10 }}>
        <dt>{label}</dt><dd>{formatPaise(Number(value))}</dd>
      </div>)}
    </dl>
    {!!invoice.counterReturns?.length && <div style={{ marginTop: 14 }}>
      <strong>Return adjustments</strong>
      {invoice.counterReturns.map(entry => <p key={entry.reference}>
        {entry.quantity} × {entry.description} · Credit {formatPaise(entry.creditPaise)} · GST {formatPaise(entry.gstPaise)}
        {entry.refundPaise > 0 ? ' · Refunded ' + formatPaise(entry.refundPaise) : ''}
      </p>)}
    </div>}
    {invoice.invoiceTerms && <p style={{ marginTop: 14 }}>{invoice.invoiceTerms}</p>}
  </article>;
}

export function InvoiceDocument({ invoice }: { invoice: WorkshopInvoiceDto }) {
  const sheet = useRef<HTMLDivElement>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  function print() {
    if (!sheet.current) return;
    const popup = window.open('', '_blank', 'popup');
    if (!popup) { setMessage('Allow pop-ups to print the invoice.'); return; }
    popup.opener = null;
    popup.document.title = invoice.invoiceNumber;
    const style = popup.document.createElement('style');
    style.textContent = '@page{size:A4;margin:12mm}body{margin:0}h2,h3,p,dd{margin:0}tr{break-inside:avoid}thead{display:table-header-group}';
    popup.document.head.append(style);
    popup.document.body.append(sheet.current.cloneNode(true));
    popup.focus();
    popup.print();
  }

  async function download() {
    if (!sheet.current) return;
    setBusy(true);
    setMessage('');
    const printable = sheet.current.cloneNode(true) as HTMLDivElement;
    printable.style.width = '700px';
    try {
      const { jsPDF } = await import('jspdf');
      const pdf = new jsPDF({ format: 'a4', unit: 'mm' });
      await pdf.html(printable, { x: 0, y: 0, width: 186, windowWidth: 700, margin: [12, 12, 12, 12],
        autoPaging: 'text', html2canvas: { backgroundColor: '#fff' } });
      pdf.save(invoice.invoiceNumber + '.pdf');
    } catch {
      setMessage('Could not generate the PDF. Try again or use A4 Print.');
    } finally {
      printable.remove();
      setBusy(false);
    }
  }

  return <div className="space-y-2">
    <div ref={sheet} className="rounded-md border border-[#CBD5E1]"><InvoiceSheet invoice={invoice} /></div>
    <div className="flex flex-wrap gap-2">
      <Button variant="outline" size="sm" onClick={print}>A4 Print</Button>
      <Button variant="outline" size="sm" disabled={busy} onClick={download}>Download PDF</Button>
    </div>
    {message && <p role="alert">{message}</p>}
  </div>;
}
