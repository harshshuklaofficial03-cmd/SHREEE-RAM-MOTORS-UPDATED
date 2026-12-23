'use client';

import React, { useRef, useState } from 'react';
import { Download, MessageCircle, Printer } from 'lucide-react';
import { SrmShieldWatermark } from '@/components/brand/srm-brand';
import { WORKSHOP_CONFIG } from '@/lib/config';
import {
  generatePdfBlobFromElement,
  printA4Element,
  shareDocumentWithWhatsApp,
} from '@/lib/document-utils';
import { Button } from '@/components/ui/button';

export interface A4DocumentShellProps {
  docLabel: string;
  docNumber: string;
  dateLabel: string;
  statusLabel: string;
  extraHeaderLine?: string;
  customerName: string;
  customerPhone: string;
  vehicleReg?: string;
  carModel?: string;
  odometerIn?: number | null;
  odometerOut?: number | null;
  includeOdometerOut?: boolean;
  bayOrAdvisor?: string;
  filename: string;
  shareTitle: string;
  whatsappText: string;
  whatsappPhone?: string;
  children: React.ReactNode;
}

export function A4DocumentShell({
  docLabel,
  docNumber,
  dateLabel,
  statusLabel,
  extraHeaderLine,
  customerName,
  customerPhone,
  vehicleReg,
  carModel,
  odometerIn,
  odometerOut,
  includeOdometerOut = true,
  bayOrAdvisor,
  filename,
  shareTitle,
  whatsappText,
  whatsappPhone,
  children,
}: A4DocumentShellProps) {
  const sheetRef = useRef<HTMLDivElement>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  const handlePrint = () => {
    if (!sheetRef.current) return;
    setMessage('');
    const ok = printA4Element(sheetRef.current, docNumber);
    if (!ok) setMessage('Allow pop-ups to print the document.');
  };

  const handleDownload = async () => {
    if (!sheetRef.current) return;
    setBusy(true);
    setMessage('');
    try {
      const blob = await generatePdfBlobFromElement(sheetRef.current);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
    } catch {
      setMessage('Could not generate the PDF. Try again or use A4 Print.');
    } finally {
      setBusy(false);
    }
  };

  const handleShare = async () => {
    if (!sheetRef.current) return;
    setBusy(true);
    setMessage('');
    try {
      const mode = await shareDocumentWithWhatsApp({
        element: sheetRef.current,
        filename,
        title: shareTitle,
        whatsappText,
        phone: whatsappPhone,
      });
      if (mode === 'downloaded_and_opened') {
        setMessage('PDF downloaded and WhatsApp opened — attach the downloaded PDF to send.');
      }
    } catch {
      setMessage('Share cancelled or unavailable. You can download the PDF directly.');
    } finally {
      setBusy(false);
    }
  };

  const contactPhones = WORKSHOP_CONFIG.hasVerifiedPhone
    ? WORKSHOP_CONFIG.phone
    : '+91 94521 42157 / +91 98383 46562';

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="outline" size="sm" onClick={handlePrint}>
          <Printer className="w-3.5 h-3.5" aria-hidden="true" />
          A4 Print
        </Button>
        <Button type="button" variant="outline" size="sm" disabled={busy} onClick={handleDownload}>
          <Download className="w-3.5 h-3.5" aria-hidden="true" />
          Download PDF
        </Button>
        <Button type="button" variant="outline" size="sm" disabled={busy} onClick={handleShare}>
          <MessageCircle className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
          Share on WhatsApp
        </Button>
      </div>
      {message && (
        <p role="status" className="text-xs font-medium text-[#0F172A]">
          {message}
        </p>
      )}

      <div className="overflow-x-auto rounded-md border border-[#CBD5E1] bg-white p-3">
        <div
          ref={sheetRef}
          style={{
            position: 'relative',
            backgroundColor: '#ffffff',
            color: '#111111',
            fontFamily: 'Arial, Helvetica, sans-serif',
            fontSize: '11.5px',
            lineHeight: 1.44,
          }}
        >
          {/* Subtle 6% centered SRM watermark */}
          <div
            aria-hidden="true"
            style={{
              position: 'absolute',
              inset: 0,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              opacity: 0.06,
              pointerEvents: 'none',
              zIndex: 0,
            }}
          >
            <SrmShieldWatermark className="h-72 w-64 grayscale" />
          </div>

          <table className="doc-shell" style={{ width: '100%', borderCollapse: 'collapse', position: 'relative', zIndex: 1 }}>
            <thead className="doc-repeat-header">
              <tr>
                <th style={{ border: 'none', padding: '0 0 8px 0', fontWeight: 'normal', textAlign: 'left' }}>
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'flex-start',
                      border: '1.5px solid #111111',
                      padding: '9px 11px',
                      gap: '12px',
                      backgroundColor: '#ffffff',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'flex-start', gap: '10px' }}>
                      <SrmShieldWatermark className="h-11 w-10 shrink-0 grayscale" />
                      <div>
                        <div style={{ fontSize: '16.5px', fontWeight: 800, letterSpacing: '0.04em', color: '#000000' }}>
                          {WORKSHOP_CONFIG.name.toUpperCase()}
                        </div>
                        <div style={{ fontSize: '10px', color: '#333333', marginTop: '1px' }}>
                          {WORKSHOP_CONFIG.tagline}
                        </div>
                        <div style={{ fontSize: '10px', color: '#222222', marginTop: '2px' }}>
                          {WORKSHOP_CONFIG.address}
                        </div>
                        <div style={{ fontSize: '10px', color: '#222222', marginTop: '2px' }}>
                          <strong>Ph:</strong> {contactPhones} &nbsp;|&nbsp; <strong>Email:</strong> {WORKSHOP_CONFIG.email}
                        </div>
                        <div style={{ fontSize: '10px', color: '#222222', marginTop: '2px' }}>
                          <strong>Hours:</strong> {WORKSHOP_CONFIG.operatingHours.weekdays}
                        </div>
                        {extraHeaderLine && (
                          <div style={{ fontSize: '10px', color: '#111111', marginTop: '2px', fontWeight: 700 }}>
                            {extraHeaderLine}
                          </div>
                        )}
                      </div>
                    </div>

                    <div
                      style={{
                        textAlign: 'right',
                        border: '1px solid #111111',
                        padding: '6px 10px',
                        minWidth: '188px',
                        backgroundColor: '#f4f4f5',
                      }}
                    >
                      <div style={{ fontSize: '13px', fontWeight: 800, letterSpacing: '0.05em', textTransform: 'uppercase' }}>
                        {docLabel}
                      </div>
                      <div style={{ fontFamily: "'Courier New', monospace", fontSize: '11.5px', fontWeight: 700, marginTop: '2px' }}>
                        {docNumber}
                      </div>
                      <div style={{ fontSize: '10px', color: '#222222', marginTop: '2px' }}>
                        Date: {dateLabel}
                      </div>
                      <div style={{ fontSize: '10px', color: '#222222', marginTop: '2px' }}>
                        Status: <strong>{statusLabel}</strong>
                      </div>
                    </div>
                  </div>
                </th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td style={{ border: 'none', padding: 0 }}>
                  <div
                    className="srm-avoid-break"
                    style={{
                      display: 'grid',
                      gridTemplateColumns: '1fr 1fr',
                      border: '1px solid #111111',
                      marginBottom: '8px',
                    }}
                  >
                    <div style={{ padding: '7px 9px', fontSize: '10.5px' }}>
                      <div
                        style={{
                          fontSize: '9.5px',
                          fontWeight: 700,
                          textTransform: 'uppercase',
                          letterSpacing: '0.06em',
                          borderBottom: '1px solid #cccccc',
                          paddingBottom: '2px',
                          marginBottom: '4px',
                        }}
                      >
                        Customer Details
                      </div>
                      <div><strong>Name:</strong> {customerName}</div>
                      <div><strong>Mobile:</strong> {customerPhone}</div>
                    </div>
                    <div style={{ padding: '7px 9px', fontSize: '10.5px', borderLeft: '1px solid #111111' }}>
                      <div
                        style={{
                          fontSize: '9.5px',
                          fontWeight: 700,
                          textTransform: 'uppercase',
                          letterSpacing: '0.06em',
                          borderBottom: '1px solid #cccccc',
                          paddingBottom: '2px',
                          marginBottom: '4px',
                        }}
                      >
                        Vehicle &amp; Service Details
                      </div>
                      {vehicleReg ? (
                        <>
                          <div><strong>Registration:</strong> {vehicleReg}</div>
                          <div><strong>Model:</strong> {carModel || 'Passenger Vehicle'}</div>
                          {typeof odometerIn === 'number' && (
                            <div>
                              <strong>Odometer:</strong> In {odometerIn.toLocaleString('en-IN')} km
                              {includeOdometerOut && typeof odometerOut === 'number'
                                ? ` | Out ${odometerOut.toLocaleString('en-IN')} km`
                                : ''}
                            </div>
                          )}
                          {bayOrAdvisor && <div><strong>Bay / Advisor:</strong> {bayOrAdvisor}</div>}
                        </>
                      ) : (
                        <div><strong>Sale Type:</strong> Counter Spare Parts Sale</div>
                      )}
                    </div>
                  </div>
                  {children}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
