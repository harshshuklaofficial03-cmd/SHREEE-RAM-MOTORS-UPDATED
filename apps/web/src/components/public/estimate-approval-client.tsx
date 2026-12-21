'use client';

import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { RepairEstimateSummary } from '@/components/repair-estimate-summary';
import type { RepairEstimate } from '@/lib/domain-types';

async function requestEstimate(token: string, decision?: 'approved' | 'rejected', signal?: AbortSignal) {
  const response = await fetch('/api/estimate-approval', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, signal,
    body: JSON.stringify({ token, decision }), cache: 'no-store', referrerPolicy: 'no-referrer',
  });
  const json = await response.json();
  if (!response.ok) throw new Error(json.error?.message || 'The repair estimate is unavailable.');
  return json.data as RepairEstimate;
}

export function EstimateApprovalClient() {
  const [estimate, setEstimate] = useState<RepairEstimate>();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    const token = window.location.hash.slice(1);
    if (!token) {
      setError('Open the complete approval link sent by the workshop.');
      return;
    }
    requestEstimate(token, undefined, controller.signal).then(setEstimate).catch(err => {
      if (!controller.signal.aborted) setError(err.message);
    });
    return () => controller.abort();
  }, []);

  async function decide(decision: 'approved' | 'rejected') {
    setBusy(true);
    setError('');
    try {
      setEstimate(await requestEstimate(window.location.hash.slice(1), decision));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not record your decision.');
    } finally {
      setBusy(false);
    }
  }

  return <section className="mx-auto max-w-2xl space-y-4 p-6">
    <h1 className="font-heading text-2xl font-bold">Review your repair estimate</h1>
    {error && <p role="alert">{error}</p>}
    {!estimate && !error && <p role="status">Loading estimate…</p>}
    {estimate && <>
      <RepairEstimateSummary estimate={estimate} />
      {estimate.status === 'sent' && <div className="flex flex-wrap gap-2">
        <Button disabled={busy || !!error} onClick={() => decide('approved')}>Approve estimate</Button>
        <Button variant="outline" disabled={busy || !!error} onClick={() => decide('rejected')}>Reject estimate</Button>
      </div>}
      {estimate.status === 'approved' && <p role="status">Your approval has been recorded.</p>}
      {estimate.status === 'rejected' && <p role="status">Your rejection has been recorded.</p>}
    </>}
  </section>;
}
