'use client';

import React, { useMemo } from 'react';
import { A4DocumentShell } from '@/components/documents/a4-document-shell';
import { encodeQrModules, formatRs, paiseToWords } from '@/lib/document-utils';
import type { RepairEstimate, WorkshopJobCardDto } from '@/lib/domain-types';
import { formatDate } from '@/lib/utils';

export function EstimateDocument({
  card,
  estimate,
  approvalUrl,
}: {
  card: WorkshopJobCardDto;
  estimate: RepairEstimate;
  approvalUrl?: string;
}) {
  const parts = estimate.items.filter((i) => !i.isLabor);
  const labour = estimate.items.filter((i) => i.isLabor);
  const partsSubtotal = parts.reduce((s, p) => s + p.quantity * p.unitPricePaise, 0);
  const labourSubtotal = labour.reduce((s, l) => s + l.quantity * l.unitPricePaise, 0);
  const taxableValue = Math.max(0, estimate.subtotalPaise - estimate.discountPaise);
  const hasGst = estimate.gstRatePercent > 0 || estimate.taxAmountPaise > 0;
  const qr = useMemo(() => (approvalUrl ? encodeQrModules(approvalUrl) : null), [approvalUrl]);

  const dateText = estimate.validUntil
    ? `${formatDate(card.createdAt)} (Valid till ${formatDate(estimate.validUntil)})`
    : formatDate(card.createdAt);

  const whatsappMsg = approvalUrl
    ? `Please review repair estimate ${estimate.estimateNumber} (Rev ${estimate.revision}) for ${card.registrationNumber} — Total ${formatRs(estimate.totalAmountPaise)}. Approve here: ${approvalUrl}`
    : `Repair estimate ${estimate.estimateNumber} (Rev ${estimate.revision}) for ${card.registrationNumber} — Total ${formatRs(estimate.totalAmountPaise)}.`;

  return (
    <A4DocumentShell
      docLabel="Repair Estimate"
      docNumber={`${estimate.estimateNumber} (Rev ${estimate.revision})`}
      dateLabel={dateText}
      statusLabel={estimate.status.toUpperCase()}
      customerName={card.customerName}
      customerPhone={card.customerPhone}
      vehicleReg={card.registrationNumber}
      carModel={card.carModel}
      odometerIn={card.odometerIn}
      includeOdometerOut={false}
      bayOrAdvisor={`${card.bayNumber} · ${card.supervisorName}`}
      filename={`${estimate.estimateNumber}-Rev${estimate.revision}.pdf`}
      shareTitle={`Repair Estimate ${estimate.estimateNumber} — Shree Ram Motors`}
      whatsappText={whatsappMsg}
      whatsappPhone={card.customerPhone}
    >
      {/* Inspection Summary */}
      <div className="srm-avoid-break" style={{ border: '1px solid #111111', padding: '7px 9px', marginBottom: '8px', fontSize: '10.5px' }}>
        <strong>Inspection Summary:</strong> {card.diagnosisNotes || '—'}
      </div>

      {/* Spare Parts Table */}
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
          {parts.length === 0 ? (
            <tr>
              <td colSpan={5} style={{ border: '1px solid #111111', padding: '6px', textAlign: 'center', color: '#555555' }}>
                No spare parts included.
              </td>
            </tr>
          ) : (
            parts.map((p, idx) => (
              <tr key={idx}>
                <td style={{ border: '1px solid #111111', padding: '4.5px 6px', textAlign: 'center' }}>{idx + 1}</td>
                <td style={{ border: '1px solid #111111', padding: '4.5px 6px' }}>
                  {p.description}{p.customerSupplied ? ' (Customer supplied)' : ''}
                </td>
                <td style={{ border: '1px solid #111111', padding: '4.5px 6px', textAlign: 'right' }}>{p.quantity}</td>
                <td style={{ border: '1px solid #111111', padding: '4.5px 6px', textAlign: 'right', whiteSpace: 'nowrap' }}>{formatRs(p.unitPricePaise)}</td>
                <td style={{ border: '1px solid #111111', padding: '4.5px 6px', textAlign: 'right', fontWeight: 700, whiteSpace: 'nowrap' }}>{formatRs(p.quantity * p.unitPricePaise)}</td>
              </tr>
            ))
          )}
        </tbody>
      </table>

      {/* Labour Table */}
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
          {labour.length === 0 ? (
            <tr>
              <td colSpan={4} style={{ border: '1px solid #111111', padding: '6px', textAlign: 'center', color: '#555555' }}>
                No labour charges included.
              </td>
            </tr>
          ) : (
            labour.map((l, idx) => (
              <tr key={idx}>
                <td style={{ border: '1px solid #111111', padding: '4.5px 6px', textAlign: 'center' }}>{idx + 1}</td>
                <td style={{ border: '1px solid #111111', padding: '4.5px 6px' }}>{l.description}</td>
                <td style={{ border: '1px solid #111111', padding: '4.5px 6px', textAlign: 'center' }}>{l.hours ? `${l.hours}h` : '—'}</td>
                <td style={{ border: '1px solid #111111', padding: '4.5px 6px', textAlign: 'right', fontWeight: 700, whiteSpace: 'nowrap' }}>{formatRs(l.quantity * l.unitPricePaise)}</td>
              </tr>
            ))
          )}
        </tbody>
      </table>

      {/* Summary & Totals */}
      <div className="srm-avoid-break" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '10px', marginBottom: '8px' }}>
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '6px' }}>
          <div style={{ border: '1px solid #111111', padding: '6px 8px', fontSize: '9.8px' }}>
            <strong>Estimated Total in Words:</strong> {paiseToWords(estimate.totalAmountPaise)}
          </div>
          <div style={{ border: '1px solid #111111', padding: '6px 8px', fontSize: '9.8px' }}>
            <strong>Estimate Terms:</strong>
            <ul style={{ paddingLeft: '15px', margin: '3px 0 0 0' }}>
              <li>No additional work or spare part issuance begins without customer approval.</li>
              <li>Estimate valid until {estimate.validUntil ? formatDate(estimate.validUntil) : '7 days from issue'}.</li>
            </ul>
          </div>
        </div>
        <table style={{ width: '268px', borderCollapse: 'collapse', fontSize: '10.5px' }}>
          <tbody>
            <tr>
              <td style={{ border: '1px solid #111111', padding: '4px 7px' }}>Parts Subtotal</td>
              <td style={{ border: '1px solid #111111', padding: '4px 7px', textAlign: 'right' }}>{formatRs(partsSubtotal)}</td>
            </tr>
            <tr>
              <td style={{ border: '1px solid #111111', padding: '4px 7px' }}>Labour Subtotal</td>
              <td style={{ border: '1px solid #111111', padding: '4px 7px', textAlign: 'right' }}>{formatRs(labourSubtotal)}</td>
            </tr>
            {estimate.discountPaise > 0 && (
              <tr>
                <td style={{ border: '1px solid #111111', padding: '4px 7px' }}>Discount</td>
                <td style={{ border: '1px solid #111111', padding: '4px 7px', textAlign: 'right' }}>{formatRs(-estimate.discountPaise)}</td>
              </tr>
            )}
            {hasGst && (
              <>
                <tr>
                  <td style={{ border: '1px solid #111111', padding: '4px 7px' }}>Taxable Value</td>
                  <td style={{ border: '1px solid #111111', padding: '4px 7px', textAlign: 'right' }}>{formatRs(taxableValue)}</td>
                </tr>
                <tr>
                  <td style={{ border: '1px solid #111111', padding: '4px 7px' }}>Applicable GST ({estimate.gstRatePercent}%)</td>
                  <td style={{ border: '1px solid #111111', padding: '4px 7px', textAlign: 'right' }}>{formatRs(estimate.taxAmountPaise)}</td>
                </tr>
              </>
            )}
            <tr>
              <td style={{ border: '1px solid #111111', padding: '4px 7px', backgroundColor: '#ececec', fontWeight: 800 }}>Estimated Total</td>
              <td style={{ border: '1px solid #111111', padding: '4px 7px', backgroundColor: '#ececec', fontWeight: 800, textAlign: 'right' }}>{formatRs(estimate.totalAmountPaise)}</td>
            </tr>
          </tbody>
        </table>
      </div>

      {/* Customer Approval Section with Real QR & Clickable Link */}
      <div className="srm-avoid-break" style={{ border: '1px solid #111111', padding: '8px 10px', backgroundColor: '#fafafa', fontSize: '10.5px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px' }}>
          <div style={{ flex: 1 }}>
            <p style={{ margin: 0 }}><strong>Customer Approval Section:</strong></p>
            <p style={{ margin: '4px 0 0 0' }}>
              [ &nbsp; ] Approved &nbsp;&nbsp;&nbsp;&nbsp; [ &nbsp; ] Rejected / Revision Requested &nbsp;&nbsp;&nbsp;&nbsp; Date: _______________
            </p>
            {approvalUrl && estimate.status === 'sent' && (
              <p style={{ margin: '4px 0 0 0', fontSize: '9.5px', wordBreak: 'break-all' }}>
                <strong>Online Approval Link{estimate.validUntil ? ` (Expires ${formatDate(estimate.validUntil)})` : ''}:</strong>{' '}
                <a href={approvalUrl} target="_blank" rel="noopener noreferrer" style={{ color: '#111111', textDecoration: 'underline' }}>
                  {approvalUrl}
                </a>
              </p>
            )}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '18px', marginTop: '8px' }}>
              <div style={{ borderTop: '1px solid #111111', paddingTop: '4px', fontSize: '10px', textAlign: 'center', marginTop: '20px' }}>
                Customer Signature &amp; Approval
              </div>
              <div style={{ borderTop: '1px solid #111111', paddingTop: '4px', fontSize: '10px', textAlign: 'center', marginTop: '20px' }}>
                Authorized Workshop Signatory
              </div>
            </div>
          </div>
          {qr && (
            <div style={{ border: '1px solid #111111', backgroundColor: '#ffffff', padding: '4px', textAlign: 'center', fontSize: '8.5px', flexShrink: 0 }}>
              <svg viewBox={`0 0 ${qr.size} ${qr.size}`} width="72" height="72" aria-label="Estimate Approval QR Code">
                <rect x="0" y="0" width={qr.size} height={qr.size} fill="#ffffff" />
                {qr.rects.map((r, i) => (
                  <rect key={i} x={r.x} y={r.y} width={1} height={1} fill="#111111" />
                ))}
              </svg>
              <div style={{ marginTop: '2px', fontWeight: 700 }}>Scan to Approve</div>
            </div>
          )}
        </div>
      </div>
    </A4DocumentShell>
  );
}
