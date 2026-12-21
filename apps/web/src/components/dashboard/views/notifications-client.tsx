'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';

interface NotificationItem {
  id: string;
  eventType: string;
  channel: 'WHATSAPP' | 'SMS';
  recipientPhone: string;
  recipientName: string;
  message: string;
  manualWhatsAppUrl: string;
  trackingUrl: string;
  targetHref: string;
  referenceCode: string;
  consentGiven: boolean;
  status: string;
  attempts: number;
  maxAttempts: number;
  lastError: string;
  providerResponse: string;
  isRead: boolean;
  createdAt: string;
}

export function NotificationsClient() {
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [phone, setPhone] = useState('');
  const [refCode, setRefCode] = useState('');
  const [eventType, setEventType] = useState('BOOKING_CONFIRMATION');
  const [channel, setChannel] = useState<'WHATSAPP' | 'SMS'>('WHATSAPP');
  const [consent, setConsent] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const load = useCallback(async () => {
    const res = await fetch('/api/dashboard/notifications', { cache: 'no-store' });
    const json = await res.json();
    if (!res.ok) {
      setError(json.error?.message || 'Failed to load notifications');
      return;
    }
    setItems(json.data.items);
    setUnreadCount(json.data.unreadCount);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function post(payload: Record<string, unknown>, okMsg: string) {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const res = await fetch('/api/dashboard/notifications', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error?.message || 'Action failed');
      setNotice(okMsg);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Action failed');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">
            Notifications &amp; Delivery Log ({unreadCount} unread)
          </h1>
          <p className="text-sm text-slate-500">
            WhatsApp/SMS outbox with consent checks, retries, and free manual WhatsApp fallback. No paid API is called unless configured.
          </p>
        </div>
        <Button
          variant="outline"
          disabled={busy || unreadCount === 0}
          onClick={() => post({ action: 'markAllRead' }, 'All notifications marked read.')}
        >
          Mark All Read
        </Button>
      </div>

      {error && <p className="text-sm text-red-600">{error}</p>}
      {notice && <p className="text-sm text-emerald-700">{notice}</p>}

      <Card className="space-y-3 p-4">
        <h2 className="font-semibold text-slate-900">Queue Customer Notification (Mock / Manual Fallback)</h2>
        <div className="grid gap-2 sm:grid-cols-4">
          <select
            className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
            value={eventType}
            onChange={(e) => setEventType(e.target.value)}
          >
            <option value="BOOKING_CONFIRMATION">Booking Confirmation</option>
            <option value="PICKUP_UPDATE">Pickup Update</option>
            <option value="VEHICLE_RECEIVED">Vehicle Received</option>
            <option value="REPAIR_APPROVAL">Repair Approval</option>
            <option value="VEHICLE_STATUS">Vehicle Status</option>
            <option value="INVOICE_READY">Invoice Ready</option>
            <option value="SERVICE_REMINDER">Service Reminder</option>
          </select>
          <select
            className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
            value={channel}
            onChange={(e) => setChannel(e.target.value as 'WHATSAPP' | 'SMS')}
          >
            <option value="WHATSAPP">WhatsApp</option>
            <option value="SMS">SMS</option>
          </select>
          <Input placeholder="Customer phone" value={phone} onChange={(e) => setPhone(e.target.value)} />
          <Input placeholder="Ref code (e.g. SRM-BK-...)" value={refCode} onChange={(e) => setRefCode(e.target.value)} />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label className="flex items-center gap-2 text-xs text-slate-700">
            <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
            Customer consent obtained
          </label>
          <Button
            variant="accent"
            disabled={busy || !phone}
            onClick={() =>
              post(
                {
                  action: 'dispatch',
                  eventType,
                  channel,
                  recipientPhone: phone,
                  referenceCode: refCode,
                  trackingUrl: refCode ? `${window.location.origin}/track?code=${encodeURIComponent(refCode)}` : '',
                  consentGiven: consent,
                  mockMode: true,
                },
                'Notification queued with manual WhatsApp fallback.',
              )
            }
          >
            Queue Mock Notification
          </Button>
        </div>
      </Card>

      <Card className="divide-y p-4">
        {items.length === 0 ? (
          <p className="text-sm text-slate-500">No notifications logged yet.</p>
        ) : (
          items.map((item) => (
            <div key={item.id} className="flex flex-wrap items-start justify-between gap-3 py-3">
              <div className="space-y-1">
                <p className="text-sm font-medium text-slate-900">
                  {!item.isRead && <span className="mr-2 inline-block h-2 w-2 rounded-full bg-[#EA580C]" />}
                  {item.eventType} · {item.channel} ·{' '}
                  <span className="text-xs font-semibold text-slate-600">{item.status}</span>
                </p>
                <p className="text-xs text-slate-700">{item.message}</p>
                <p className="text-xs text-slate-500">
                  To: {item.recipientPhone} · Attempts: {item.attempts}/{item.maxAttempts}
                  {item.lastError ? ` · Error: ${item.lastError}` : ''}
                </p>
                {item.providerResponse && (
                  <p className="text-[11px] text-slate-500">{item.providerResponse}</p>
                )}
              </div>
              <div className="flex flex-wrap gap-1.5">
                <Link
                  href={item.targetHref || '/dashboard'}
                  className="rounded-md border border-slate-300 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  Open Record
                </Link>
                {item.manualWhatsAppUrl && (
                  <a
                    href={item.manualWhatsAppUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="rounded-md border border-emerald-600 px-2.5 py-1.5 text-xs font-medium text-emerald-700 hover:bg-emerald-50"
                  >
                    WhatsApp Fallback
                  </a>
                )}
                {item.status === 'FAILED' && (
                  <Button
                    variant="outline"
                    disabled={busy}
                    onClick={() => post({ action: 'retry', id: item.id }, 'Retry attempted.')}
                  >
                    Retry
                  </Button>
                )}
                {!item.isRead && (
                  <Button
                    variant="outline"
                    disabled={busy}
                    onClick={() => post({ action: 'markRead', id: item.id }, 'Marked read.')}
                  >
                    Mark Read
                  </Button>
                )}
              </div>
            </div>
          ))
        )}
      </Card>
    </div>
  );
}
