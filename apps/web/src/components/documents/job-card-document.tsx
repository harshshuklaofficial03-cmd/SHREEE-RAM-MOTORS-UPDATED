'use client';

import React from 'react';
import { A4DocumentShell } from '@/components/documents/a4-document-shell';
import { formatRs } from '@/lib/document-utils';
import type { WorkshopJobCardDto } from '@/lib/domain-types';
import { formatDate } from '@/lib/utils';

export function JobCardDocument({ card }: { card: WorkshopJobCardDto }) {
  const allParts = [
    ...card.partsUsed.map((p) => ({
      partNumber: p.partNumber || 'PART',
      name: p.customerSupplied ? `${p.name} (Customer supplied)` : p.name,
      qty: p.quantity,
      rate: p.unitPricePaise,
    })),
    ...(card.reservations || []).map((r) => ({
      partNumber: r.partNumber || 'RES',
      name: `${r.name} (Reserved)`,
      qty: r.quantity,
      rate: r.unitPricePaise,
    })),
  ];

  const partsSubtotal = allParts.reduce((s, p) => s + p.qty * p.rate, 0);
  const labourSubtotal = card.laborItems.reduce((s, l) => s + l.amountPaise, 0);
  const netEstimated = partsSubtotal + labourSubtotal;

  return (
    <A4DocumentShell
      docLabel="Workshop Job Card"
      docNumber={card.cardNumber}
      dateLabel={formatDate(card.createdAt)}
      statusLabel={card.status}
      customerName={card.customerName}
      customerPhone={card.customerPhone}
      vehicleReg={card.registrationNumber}
      carModel={card.carModel}
      odometerIn={card.odometerIn}
      odometerOut={card.odometerOut}
      includeOdometerOut={true}
      bayOrAdvisor={`${card.bayNumber} · ${card.supervisorName}`}
      filename={`${card.cardNumber}.pdf`}
      shareTitle={`Job Card ${card.cardNumber} — Shree Ram Motors`}
      whatsappText={`Shree Ram Motors Job Card ${card.cardNumber} (${card.registrationNumber} · ${card.carModel}) — Status: ${card.status}.`}
      whatsappPhone={card.customerPhone}
    >
      {/* Fuel Level, Condition & Accessories Checklist */}
      <div
        className="srm-avoid-break"
        style={{
          display: 'grid',
          gridTemplateColumns: '1fr 1.5fr',
          border: '1px solid #111111',
          marginBottom: '8px',
          fontSize: '10px',
        }}
      >
        <div style={{ padding: '6px 9px' }}>
          <div style={{ fontSize: '9px', fontWeight: 700, textTransform: 'uppercase', borderBottom: '1px solid #cccccc', paddingBottom: '2px', marginBottom: '4px' }}>
            Fuel Level &amp; Condition
          </div>
          <div><strong>Fuel:</strong> [ ] E &nbsp; [ ] 1/4 &nbsp; [ ] 1/2 &nbsp; [ ] 3/4 &nbsp; [ ] F</div>
          <div style={{ marginTop: '2px' }}><strong>Body Condition:</strong> Checked at check-in</div>
        </div>
        <div style={{ padding: '6px 9px', borderLeft: '1px solid #111111' }}>
          <div style={{ fontSize: '9px', fontWeight: 700, textTransform: 'uppercase', borderBottom: '1px solid #cccccc', paddingBottom: '2px', marginBottom: '4px' }}>
            Vehicle Accessories Checklist (Check-In)
          </div>
          <div>[ ] Spare Wheel &nbsp;&nbsp; [ ] Jack &amp; Tool Kit &nbsp;&nbsp; [ ] Floor Mats</div>
          <div style={{ marginTop: '2px' }}>[ ] First-Aid / Triangle &nbsp;&nbsp; [ ] Dashcam / SD &nbsp;&nbsp; [ ] Wheel Caps</div>
        </div>
      </div>

      {/* Complaints, Diagnosis & Work Performed */}
      <div className="srm-avoid-break" style={{ border: '1px solid #111111', padding: '7px 9px', marginBottom: '8px', fontSize: '10.5px' }}>
        <p style={{ margin: 0 }}><strong>Customer Complaints:</strong> {card.complaintNotes || '—'}</p>
        <p style={{ margin: '3px 0 0 0' }}><strong>Inspection &amp; Diagnosis:</strong> {card.diagnosisNotes || '—'}</p>
        {card.workPerformed && (
          <p style={{ margin: '3px 0 0 0' }}>
            <strong>Work Performed{card.assignedMechanicName ? ` (${card.assignedMechanicName})` : ''}:</strong> {card.workPerformed}
          </p>
        )}
      </div>

      {/* Spare Parts Table */}
      <div style={{ fontSize: '10px', fontWeight: 800, textTransform: 'uppercase', backgroundColor: '#ececec', border: '1px solid #111111', borderBottom: 'none', padding: '4.5px 8px' }}>
        Spare Parts &amp; Consumables
      </div>
      <table className="data-table" style={{ width: '100%', borderCollapse: 'collapse', marginBottom: '8px', fontSize: '10.5px' }}>
        <thead>
          <tr>
            <th style={{ border: '1px solid #111111', backgroundColor: '#f5f5f5', padding: '4.5px 6px', textAlign: 'center', width: '32px' }}>#</th>
            <th style={{ border: '1px solid #111111', backgroundColor: '#f5f5f5', padding: '4.5px 6px', textAlign: 'left', width: '96px' }}>Part No.</th>
            <th style={{ border: '1px solid #111111', backgroundColor: '#f5f5f5', padding: '4.5px 6px', textAlign: 'left' }}>Description</th>
            <th style={{ border: '1px solid #111111', backgroundColor: '#f5f5f5', padding: '4.5px 6px', textAlign: 'right', width: '44px' }}>Qty</th>
            <th style={{ border: '1px solid #111111', backgroundColor: '#f5f5f5', padding: '4.5px 6px', textAlign: 'right', width: '84px' }}>Unit Rate</th>
            <th style={{ border: '1px solid #111111', backgroundColor: '#f5f5f5', padding: '4.5px 6px', textAlign: 'right', width: '92px' }}>Amount</th>
          </tr>
        </thead>
        <tbody>
          {allParts.length === 0 ? (
            <tr>
              <td colSpan={6} style={{ border: '1px solid #111111', padding: '6px', textAlign: 'center', color: '#555555' }}>
                No spare parts recorded yet.
              </td>
            </tr>
          ) : (
            allParts.map((p, idx) => (
              <tr key={idx}>
                <td style={{ border: '1px solid #111111', padding: '4.5px 6px', textAlign: 'center' }}>{idx + 1}</td>
                <td style={{ border: '1px solid #111111', padding: '4.5px 6px', fontFamily: "'Courier New', monospace" }}>{p.partNumber}</td>
                <td style={{ border: '1px solid #111111', padding: '4.5px 6px' }}>{p.name}</td>
                <td style={{ border: '1px solid #111111', padding: '4.5px 6px', textAlign: 'right' }}>{p.qty}</td>
                <td style={{ border: '1px solid #111111', padding: '4.5px 6px', textAlign: 'right', whiteSpace: 'nowrap' }}>{formatRs(p.rate)}</td>
                <td style={{ border: '1px solid #111111', padding: '4.5px 6px', textAlign: 'right', fontWeight: 700, whiteSpace: 'nowrap' }}>{formatRs(p.qty * p.rate)}</td>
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
          {card.laborItems.length === 0 ? (
            <tr>
              <td colSpan={4} style={{ border: '1px solid #111111', padding: '6px', textAlign: 'center', color: '#555555' }}>
                No labour charges recorded yet.
              </td>
            </tr>
          ) : (
            card.laborItems.map((l, idx) => (
              <tr key={l.id || idx}>
                <td style={{ border: '1px solid #111111', padding: '4.5px 6px', textAlign: 'center' }}>{idx + 1}</td>
                <td style={{ border: '1px solid #111111', padding: '4.5px 6px' }}>{l.description}</td>
                <td style={{ border: '1px solid #111111', padding: '4.5px 6px', textAlign: 'center' }}>{l.hours ? `${l.hours}h` : '—'}</td>
                <td style={{ border: '1px solid #111111', padding: '4.5px 6px', textAlign: 'right', fontWeight: 700, whiteSpace: 'nowrap' }}>{formatRs(l.amountPaise)}</td>
              </tr>
            ))
          )}
        </tbody>
      </table>

      {/* Summary & Terms */}
      <div className="srm-avoid-break" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '10px', marginBottom: '8px' }}>
        <div style={{ flex: 1, border: '1px solid #111111', padding: '6px 8px', fontSize: '9.8px' }}>
          <strong>Workshop Terms &amp; Check-In Declaration:</strong>
          <ul style={{ paddingLeft: '15px', margin: '3px 0 0 0' }}>
            <li>All repairs are carried out subject to customer estimate approval.</li>
            <li>Please remove personal valuables before vehicle check-in.</li>
            <li>Old replaced parts are available for inspection at delivery.</li>
          </ul>
        </div>
        <table style={{ width: '260px', borderCollapse: 'collapse', fontSize: '10.5px' }}>
          <tbody>
            <tr>
              <td style={{ border: '1px solid #111111', padding: '4px 7px' }}>Parts Subtotal</td>
              <td style={{ border: '1px solid #111111', padding: '4px 7px', textAlign: 'right' }}>{formatRs(partsSubtotal)}</td>
            </tr>
            <tr>
              <td style={{ border: '1px solid #111111', padding: '4px 7px' }}>Labour Subtotal</td>
              <td style={{ border: '1px solid #111111', padding: '4px 7px', textAlign: 'right' }}>{formatRs(labourSubtotal)}</td>
            </tr>
            <tr>
              <td style={{ border: '1px solid #111111', padding: '4px 7px', backgroundColor: '#ececec', fontWeight: 800 }}>Estimated Net</td>
              <td style={{ border: '1px solid #111111', padding: '4px 7px', backgroundColor: '#ececec', fontWeight: 800, textAlign: 'right' }}>{formatRs(netEstimated)}</td>
            </tr>
          </tbody>
        </table>
      </div>

      {/* Signatures */}
      <div className="srm-avoid-break" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '18px', marginTop: '8px' }}>
        <div style={{ borderTop: '1px solid #111111', paddingTop: '4px', fontSize: '10px', textAlign: 'center', marginTop: '24px' }}>
          Customer Check-In &amp; Delivery Signature
        </div>
        <div style={{ borderTop: '1px solid #111111', paddingTop: '4px', fontSize: '10px', textAlign: 'center', marginTop: '24px' }}>
          Supervisor / Technician Signature ({card.supervisorName})
        </div>
      </div>
    </A4DocumentShell>
  );
}
