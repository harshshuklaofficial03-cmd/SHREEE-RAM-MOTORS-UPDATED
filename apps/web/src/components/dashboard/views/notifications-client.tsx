'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { CheckCircle2, ShieldAlert, XCircle } from 'lucide-react';
import { useRole } from '@/components/dashboard/role-context';
import { PERMISSIONS } from '@/lib/auth/permissions';
import { Badge } from '@/components/ui/badge';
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

interface PendingApprovalItem {
  id: string;
  kind: 'DISCOUNT' | 'ESTIMATE';
  title: string;
  subtitle: string;
  amountPaise: number;
  targetHref: string;
  revision?: number;
}

export function NotificationsClient() {
  const { can } = useRole();
  const router = useRouter();
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [pendingApprovals, setPendingApprovals] = useState<PendingApprovalItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [approvalNotes, setApprovalNotes] = useState<Record<string, string>>({});
  const [phone, setPhone] = useState('');
  const [refCode, setRefCode] = useState('');
  const [eventType, setEventType] = useState('BOOKING_CONFIRMATION');
  const [channel, setChannel] = useState<'WHATSAPP' | 'SMS'>('WHATSAPP');
  const [consent, setConsent] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const load = useCallback(async () => {
    if (typeof document !== 'undefined' && document.hidden) return;
    const res = await fetch('/api/dashboard/notifications', { cache: 'no-store' });
    const json = await res.json();
    if (!res.ok) {
      setError(json.error?.message || 'Failed to load notifications');
      return;
    }
    setItems(json.data.items || []);
    setPendingApprovals(json.data.pendingApprovals || []);
    setUnreadCount(json.data.unreadCount || 0);
  }, []);

  useEffect(() => {
    void load();
    const timer = setInterval(() => void load(), 25000);
    const onVis = () => {
      if (!document.hidden) void load();
    };
    document.addEventListener('visibilitychange', onVis);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', onVis);
    };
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

  async function handleDiscountApproval(invoiceId: string, action: 'APPROVE_DISCOUNT' | 'REJECT_DISCOUNT') {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const res = await fetch('/api/dashboard/invoices', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: invoiceId, action }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error?.message || 'Discount decision failed');
      setNotice(
        action === 'APPROVE_DISCOUNT'
          ? `Approved discount on ${json.data.invoiceNumber} (audit logged).`
          : `Rejected discount on ${json.data.invoiceNumber} (audit logged).`,
      );
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Discount decision failed');
    } finally {
      setBusy(false);
    }
  }

  async function handleEstimateApproval(item: PendingApprovalItem, action: 'approved' | 'rejected') {
    const note = (approvalNotes[item.id] || '').trim() || `Recorded ${action} from Approvals panel`;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const res = await fetch('/api/dashboard/job-cards/estimate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: item.id,
          action,
          revision: item.revision,
          note,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error?.message || 'Estimate decision failed');
      setNotice(`Estimate ${action} and recorded in audit logs.`);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Estimate decision failed');
    } finally {
      setBusy(false);
    }
  }

  async function openNotificationRecord(item: NotificationItem) {
    if (!item.isRead) {
      await fetch('/api/dashboard/notifications', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'markRead', id: item.id }),
      }).catch(() => {});
    }
    router.push(item.targetHref || '/dashboard');
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">
            Notifications, Pending Approvals &amp; Delivery Log ({unreadCount} unread)
          </h1>
          <p className="text-sm text-slate-500">
            Auto-refreshes every 25s. Click any alert to mark as read and jump directly to the related record.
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

      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
      {notice && <p role="status" className="text-sm text-emerald-700">{notice}</p>}

      {/* PENDING APPROVALS PANEL */}
      <Card className="space-y-3 p-4 border-amber-200 bg-amber-50/30">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 text-[#EA580C]" aria-hidden="true" />
            <h2 className="font-semibold text-slate-900">
              Pending Approvals ({pendingApprovals.length})
            </h2>
          </div>
          <Badge variant="outline">Server-enforced RBAC + Audit Logged</Badge>
        </div>
        {pendingApprovals.length === 0 ? (
          <p className="text-xs text-slate-500">No pending discount or estimate approvals right now.</p>
        ) : (
          <div className="space-y-2.5">
            {pendingApprovals.map((item) => (
              <div
                key={`${item.kind}-${item.id}`}
                className="rounded-md border border-amber-200 bg-white p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <Badge variant={item.kind === 'DISCOUNT' ? 'orange' : 'info'}>{item.kind}</Badge>
                    <Link href={item.targetHref} className="text-xs font-bold text-slate-900 hover:underline">
                      {item.title}
                    </Link>
                  </div>
                  <p className="text-xs text-slate-600">{item.subtitle}</p>
                  {item.kind === 'ESTIMATE' && can(PERMISSIONS.ESTIMATES_MANAGE) && (
                    <Input
                      placeholder="In-person approval/rejection note..."
                      value={approvalNotes[item.id] || ''}
                      onChange={(e) => setApprovalNotes((prev) => ({ ...prev, [item.id]: e.target.value }))}
                      className="h-8 text-xs mt-1 max-w-sm"
                    />
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {item.kind === 'DISCOUNT' && can(PERMISSIONS.DISCOUNT_APPROVE) && (
                    <>
                      <Button
                        size="sm"
                        variant="accent"
                        disabled={busy}
                        onClick={() => void handleDiscountApproval(item.id, 'APPROVE_DISCOUNT')}
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                        Approve
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={busy}
                        onClick={() => void handleDiscountApproval(item.id, 'REJECT_DISCOUNT')}
                      >
                        <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
                        Reject
                      </Button>
                    </>
                  )}
                  {item.kind === 'ESTIMATE' && can(PERMISSIONS.ESTIMATES_MANAGE) && (
                    <>
                      <Button
                        size="sm"
                        variant="accent"
                        disabled={busy}
                        onClick={() => void handleEstimateApproval(item, 'approved')}
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                        Approve
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={busy}
                        onClick={() => void handleEstimateApproval(item, 'rejected')}
                      >
                        <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
                        Reject
                      </Button>
                    </>
                  )}
                  <Link
                    href={item.targetHref}
                    className="rounded-md border border-slate-300 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    Open Record
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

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
                  {item.eventType.replace(/_/g, ' ')} · {item.channel} ·{' '}
                  <span className="text-xs font-semibold text-slate-600">{item.status}</span>
                </p>
                <p className="text-xs text-slate-700">{item.message}</p>
                <p className="text-xs text-slate-500">
                  To: {item.recipientPhone} · {new Date(item.createdAt).toLocaleString('en-IN')}
                  {item.lastError ? ` · Error: ${item.lastError}` : ''}
                </p>
                {item.providerResponse && (
                  <p className="text-[11px] text-slate-500">{item.providerResponse}</p>
                )}
              </div>
              <div className="flex flex-wrap gap-1.5">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => void openNotificationRecord(item)}
                >
                  Open Record
                </Button>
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
