'use client';

import React from 'react';
import { A4DocumentShell } from '@/components/documents/a4-document-shell';
import { formatRs, paiseToWords } from '@/lib/document-utils';
import type { WorkshopInvoiceDto } from '@/lib/domain-types';
import { invoiceBalance, netInvoiceAmount } from '@/lib/invoice-balance';

export function InvoiceDocument({ invoice }: { invoice: WorkshopInvoiceDto }) {
  const isDraft = invoice.status === 'DRAFT';
  const isTaxInvoice = Boolean(invoice.gstEnabled && (invoice.gstRatePercent || 0) > 0 && invoice.gstin);
  const docLabel = isDraft ? 'Draft Invoice' : isTaxInvoice ? 'Tax Invoice' : 'Service Invoice';
  const items = invoice.items || [];
  const parts = items.filter((i) => !i.isLabor);
  const labour = items.filter((i) => i.isLabor);
  const partsSubtotal = parts.reduce((s, p) => s + p.quantity * p.unitPricePaise, 0);
  const labourSubtotal = labour.reduce((s, l) => s + l.quantity * l.unitPricePaise, 0);
  const taxableValue = Math.max(0, invoice.subtotalPaise - invoice.discountPaise);
  const showGstRows = Boolean(invoice.gstEnabled && ((invoice.gstRatePercent || 0) > 0 || invoice.gstPaise > 0));
  const halfRate = (invoice.gstRatePercent || 0) / 2;
  const cgstPaise = Math.floor(invoice.gstPaise / 2);
  const sgstPaise = invoice.gstPaise - cgstPaise;
  const paid = invoice.paidAmountPaise || 0;
  const balance = invoiceBalance(invoice);
  const netTotal = netInvoiceAmount(invoice);

  const extraHeaderLine = invoice.gstin && showGstRows
    ? `GSTIN: ${invoice.gstin}  |  Place of Supply: Uttar Pradesh (09)`
    : undefined;

  return (
    <A4DocumentShell
      docLabel={docLabel}
      docNumber={invoice.invoiceNumber}
      dateLabel={invoice.issueDate}
      statusLabel={invoice.status}
      extraHeaderLine={extraHeaderLine}
      customerName={invoice.customerName}
      customerPhone={invoice.customerPhone}
      vehicleReg={invoice.saleSource === 'counter' ? undefined : invoice.registrationNumber}
      carModel={invoice.saleSource === 'counter' ? undefined : invoice.carModel}
      includeOdometerOut={false}
      bayOrAdvisor={invoice.saleSource === 'counter' ? 'Counter Sale' : `Job Card: ${invoice.jobCardNumber}`}
      filename={`${invoice.invoiceNumber}.pdf`}
      shareTitle={`${docLabel} ${invoice.invoiceNumber} — Shree Ram Motors`}
      whatsappText={`Shree Ram Motors ${docLabel} ${invoice.invoiceNumber}: Total ${formatRs(netTotal)}, Paid ${formatRs(paid)}, Balance Due ${formatRs(balance)}.`}
      whatsappPhone={invoice.customerPhone}
    >
      {/* Spare Parts Table */}
      {parts.length > 0 && (
        <>
          <div style={{ fontSize: '10px', fontWeight: 800, textTransform: 'uppercase', backgroundColor: '#ececec', border: '1px solid #111111', borderBottom: 'none', padding: '4.5px 8px' }}>
            Spare Parts &amp; Consumables
          </div>
          <table className="data-table" style={{ width: '100%', borderCollapse: 'collapse', marginBottom: '8px', fontSize: '10.5px' }}>
            <thead>
              <tr>
                <th style={{ border: '1px solid #111111', backgroundColor: '#f5f5f5', padding: '4.5px 6px', textAlign: 'center', width: '32px' }}>#</th>
                <th style={{ border: '1px solid #111111', backgroundColor: '#f5f5f5', padding: '4.5px 6px', textAlign: 'left' }}>Description</th>
                <th style={{ border: '1px solid #111111', backgroundColor: '#f5f5f5', padding: '4.5px 6px', textAlign: 'right', width: '44px' }}>Qty</th>
                <th style={{ border: '1px solid #111111', backgroundColor: '#f5f5f5', padding: '4.5px 6px', textAlign: 'right', width: '84px' }}>Unit Rate</th>
                <th style={{ border: '1px solid #111111', backgroundColor: '#f5f5f5', padding: '4.5px 6px', textAlign: 'right', width: '92px' }}>Amount</th>
              </tr>
            </thead>
            <tbody>
              {parts.map((p, idx) => (
                <tr key={idx}>
                  <td style={{ border: '1px solid #111111', padding: '4.5px 6px', textAlign: 'center' }}>{idx + 1}</td>
                  <td style={{ border: '1px solid #111111', padding: '4.5px 6px' }}>
                    {p.description}{p.customerSupplied ? ' (Customer supplied)' : ''}
                  </td>
                  <td style={{ border: '1px solid #111111', padding: '4.5px 6px', textAlign: 'right' }}>{p.quantity}</td>
                  <td style={{ border: '1px solid #111111', padding: '4.5px 6px', textAlign: 'right', whiteSpace: 'nowrap' }}>{formatRs(p.unitPricePaise)}</td>
                  <td style={{ border: '1px solid #111111', padding: '4.5px 6px', textAlign: 'right', fontWeight: 700, whiteSpace: 'nowrap' }}>{formatRs(p.quantity * p.unitPricePaise)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}

      {/* Labour Table */}
      {labour.length > 0 && (
        <>
          <div style={{ fontSize: '10px', fontWeight: 800, textTransform: 'uppercase', backgroundColor: '#ececec', border: '1px solid #111111', borderBottom: 'none', padding: '4.5px 8px' }}>
            Labour &amp; Service Charges
          </div>
          <table className="data-table" style={{ width: '100%', borderCollapse: 'collapse', marginBottom: '8px', fontSize: '10.5px' }}>
            <thead>
              <tr>
                <th style={{ border: '1px solid #111111', backgroundColor: '#f5f5f5', padding: '4.5px 6px', textAlign: 'center', width: '32px' }}>#</th>
                <th style={{ border: '1px solid #111111', backgroundColor: '#f5f5f5', padding: '4.5px 6px', textAlign: 'left' }}>Service / Labour Description</th>
                <th style={{ border: '1px solid #111111', backgroundColor: '#f5f5f5', padding: '4.5px 6px', textAlign: 'center', width: '60px' }}>Hours</th>
                <th style={{ border: '1px solid #111111', backgroundColor: '#f5f5f5', padding: '4.5px 6px', textAlign: 'right', width: '92px' }}>Amount</th>
              </tr>
            </thead>
            <tbody>
              {labour.map((l, idx) => (
                <tr key={idx}>
                  <td style={{ border: '1px solid #111111', padding: '4.5px 6px', textAlign: 'center' }}>{idx + 1}</td>
                  <td style={{ border: '1px solid #111111', padding: '4.5px 6px' }}>{l.description}</td>
                  <td style={{ border: '1px solid #111111', padding: '4.5px 6px', textAlign: 'center' }}>{l.hours ? `${l.hours}h` : '—'}</td>
                  <td style={{ border: '1px solid #111111', padding: '4.5px 6px', textAlign: 'right', fontWeight: 700, whiteSpace: 'nowrap' }}>{formatRs(l.quantity * l.unitPricePaise)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}

      {/* Summary, Amount in Words, Payment Details & Terms */}
      <div className="srm-avoid-break" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '10px', marginBottom: '8px' }}>
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '6px' }}>
          <div style={{ border: '1px solid #111111', padding: '6px 8px', fontSize: '9.8px' }}>
            <strong>Amount in Words:</strong> {paiseToWords(netTotal)}
          </div>
          <div style={{ border: '1px solid #111111', padding: '6px 8px', fontSize: '9.8px' }}>
            <strong>Payment Status:</strong> {balance <= 0 ? 'PAID' : paid > 0 ? 'PARTIALLY PAID' : 'UNPAID'} · Paid: <strong>{formatRs(paid)}</strong> · Balance Due: <strong>{formatRs(balance)}</strong>
            {invoice.dueDate && <span> · Due: {invoice.dueDate}</span>}
          </div>
          {!!invoice.counterReturns?.length && (
            <div style={{ border: '1px solid #111111', padding: '6px 8px', fontSize: '9.5px' }}>
              <strong>Return Adjustments:</strong>
              {invoice.counterReturns.map((entry) => (
                <div key={entry.reference}>
                  {entry.quantity} × {entry.description} · Credit {formatRs(entry.creditPaise)}
                  {entry.gstPaise > 0 ? ` · GST ${formatRs(entry.gstPaise)}` : ''}
                  {entry.refundPaise > 0 ? ` · Refunded ${formatRs(entry.refundPaise)}` : ''}
                </div>
              ))}
            </div>
          )}
          <div style={{ border: '1px solid #111111', padding: '6px 8px', fontSize: '9.5px' }}>
            <strong>Terms &amp; Conditions:</strong>
            <ul style={{ paddingLeft: '15px', margin: '3px 0 0 0' }}>
              {!showGstRows && <li>Non-GST service invoice (GST not charged on this document).</li>}
              <li>{invoice.invoiceTerms || 'All work carried out per approved digital job card.'}</li>
              <li>Subject to Prayagraj, Uttar Pradesh jurisdiction.</li>
            </ul>
          </div>
        </div>

        <table style={{ width: '268px', borderCollapse: 'collapse', fontSize: '10.5px' }}>
          <tbody>
            {parts.length > 0 && (
              <tr>
                <td style={{ border: '1px solid #111111', padding: '4px 7px' }}>Parts Subtotal</td>
                <td style={{ border: '1px solid #111111', padding: '4px 7px', textAlign: 'right' }}>{formatRs(partsSubtotal)}</td>
              </tr>
            )}
            {labour.length > 0 && (
              <tr>
                <td style={{ border: '1px solid #111111', padding: '4px 7px' }}>Labour Subtotal</td>
                <td style={{ border: '1px solid #111111', padding: '4px 7px', textAlign: 'right' }}>{formatRs(labourSubtotal)}</td>
              </tr>
            )}
            {invoice.discountPaise > 0 && (
              <tr>
                <td style={{ border: '1px solid #111111', padding: '4px 7px' }}>Discount</td>
                <td style={{ border: '1px solid #111111', padding: '4px 7px', textAlign: 'right' }}>{formatRs(-invoice.discountPaise)}</td>
              </tr>
            )}
            {showGstRows && (
              <>
                <tr>
                  <td style={{ border: '1px solid #111111', padding: '4px 7px' }}>Taxable Value</td>
                  <td style={{ border: '1px solid #111111', padding: '4px 7px', textAlign: 'right' }}>{formatRs(taxableValue)}</td>
                </tr>
                <tr>
                  <td style={{ border: '1px solid #111111', padding: '4px 7px' }}>CGST @ {halfRate}%</td>
                  <td style={{ border: '1px solid #111111', padding: '4px 7px', textAlign: 'right' }}>{formatRs(cgstPaise)}</td>
                </tr>
                <tr>
                  <td style={{ border: '1px solid #111111', padding: '4px 7px' }}>SGST @ {halfRate}%</td>
                  <td style={{ border: '1px solid #111111', padding: '4px 7px', textAlign: 'right' }}>{formatRs(sgstPaise)}</td>
                </tr>
              </>
            )}
            <tr>
              <td style={{ border: '1px solid #111111', padding: '4px 7px', backgroundColor: '#ececec', fontWeight: 800 }}>
                {showGstRows ? 'Grand Total (Incl. GST)' : 'Grand Total'}
              </td>
              <td style={{ border: '1px solid #111111', padding: '4px 7px', backgroundColor: '#ececec', fontWeight: 800, textAlign: 'right' }}>
                {formatRs(invoice.totalAmountPaise)}
              </td>
            </tr>
            {Boolean(invoice.creditAmountPaise) && (
              <>
                <tr>
                  <td style={{ border: '1px solid #111111', padding: '4px 7px' }}>Return Credits</td>
                  <td style={{ border: '1px solid #111111', padding: '4px 7px', textAlign: 'right' }}>{formatRs(-(invoice.creditAmountPaise || 0))}</td>
                </tr>
                <tr>
                  <td style={{ border: '1px solid #111111', padding: '4px 7px', fontWeight: 700 }}>Net Total</td>
                  <td style={{ border: '1px solid #111111', padding: '4px 7px', fontWeight: 700, textAlign: 'right' }}>{formatRs(netTotal)}</td>
                </tr>
              </>
            )}
            <tr>
              <td style={{ border: '1px solid #111111', padding: '4px 7px' }}>Amount Paid</td>
              <td style={{ border: '1px solid #111111', padding: '4px 7px', textAlign: 'right' }}>{formatRs(paid)}</td>
            </tr>
            <tr>
              <td style={{ border: '1px solid #111111', padding: '4px 7px', fontWeight: 700 }}>Balance Due</td>
              <td style={{ border: '1px solid #111111', padding: '4px 7px', fontWeight: 700, textAlign: 'right' }}>{formatRs(balance)}</td>
            </tr>
          </tbody>
        </table>
      </div>

      {/* Signatures */}
      <div className="srm-avoid-break" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '18px', marginTop: '8px' }}>
        <div style={{ borderTop: '1px solid #111111', paddingTop: '4px', fontSize: '10px', textAlign: 'center', marginTop: '24px' }}>
          Customer Signature (Vehicle Received in Good Order)
        </div>
        <div style={{ borderTop: '1px solid #111111', paddingTop: '4px', fontSize: '10px', textAlign: 'center', marginTop: '24px' }}>
          For Shree Ram Motors (Authorized Signatory)
        </div>
      </div>
    </A4DocumentShell>
  );
}
