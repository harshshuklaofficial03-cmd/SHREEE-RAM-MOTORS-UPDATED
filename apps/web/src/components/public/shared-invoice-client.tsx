'use client';

import { useEffect, useState } from 'react';
import { InvoiceDocument } from '@/components/invoice-document';
import type { WorkshopInvoiceDto } from '@/lib/domain-types';

export function SharedInvoiceClient() {
  const [invoice, setInvoice] = useState<WorkshopInvoiceDto>();
  const [error, setError] = useState('');
  useEffect(() => {
    const controller = new AbortController();
    const token = window.location.hash.slice(1);
    if (!token) {
      setError('Open the complete invoice link sent by the workshop.');
      return;
    }
    fetch('/api/invoice-access', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token }), cache: 'no-store', referrerPolicy: 'no-referrer', signal: controller.signal,
    }).then(async response => {
      const json = await response.json();
      if (!response.ok) throw new Error(json.error?.message || 'This invoice link is unavailable.');
      if (!controller.signal.aborted) setInvoice(json.data);
    }).catch(err => { if (!controller.signal.aborted) setError(err.message); });
    return () => controller.abort();
  }, []);

  return <section className="mx-auto max-w-3xl space-y-4 p-6">
    <h1 className="font-heading text-2xl font-bold">Your workshop invoice</h1>
    {error && <p role="alert">{error}</p>}
    {!error && !invoice && <p role="status">Loading invoice?</p>}
    {invoice && <InvoiceDocument invoice={invoice} />}
  </section>;
}
