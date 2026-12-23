'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Bell, Menu, ShieldCheck, UserCheck, ExternalLink, ArrowLeftRight, CheckCheck } from 'lucide-react';
import { useRole } from '@/components/dashboard/role-context';
import { Badge } from '@/components/ui/badge';

interface HeaderNotifItem {
  id: string;
  eventType: string;
  message: string;
  targetHref: string;
  isRead: boolean;
  createdAt: string;
}

export function DashboardHeader({
  onOpenMobileSidebar,
}: {
  onOpenMobileSidebar: () => void;
}) {
  const { user, isAdmin, logout } = useRole();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [pendingCount, setPendingCount] = useState(0);
  const [latest, setLatest] = useState<HeaderNotifItem[]>([]);
  const panelRef = useRef<HTMLDivElement>(null);

  const loadSummary = useCallback(async () => {
    if (typeof document !== 'undefined' && document.hidden) return;
    try {
      const res = await fetch('/api/dashboard/notifications?summary=1', { cache: 'no-store' });
      const json = await res.json();
      if (res.ok && json.success) {
        setUnreadCount(json.data.unreadCount || 0);
        setPendingCount(json.data.pendingApprovalsCount || 0);
        setLatest(json.data.items || []);
      }
    } catch {
      // Non-blocking background poll
    }
  }, []);

  useEffect(() => {
    void loadSummary();
    const timer = setInterval(() => void loadSummary(), 25000);
    const onVis = () => {
      if (!document.hidden) void loadSummary();
    };
    document.addEventListener('visibilitychange', onVis);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [loadSummary]);

  useEffect(() => {
    if (!open) return;
    const onClickOutside = (e: MouseEvent) => {
      if (panelRef.current && !panelRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onClickOutside);
    return () => document.removeEventListener('mousedown', onClickOutside);
  }, [open]);

  const markReadAndOpen = async (item: HeaderNotifItem) => {
    setOpen(false);
    if (!item.isRead) {
      setUnreadCount((c) => Math.max(0, c - 1));
      setLatest((prev) => prev.map((n) => (n.id === item.id ? { ...n, isRead: true } : n)));
      await fetch('/api/dashboard/notifications', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'markRead', id: item.id }),
      }).catch(() => {});
    }
    router.push(item.targetHref || '/dashboard/notifications');
  };

  const markAllRead = async () => {
    setUnreadCount(0);
    setLatest((prev) => prev.map((n) => ({ ...n, isRead: true })));
    await fetch('/api/dashboard/notifications', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'markAllRead' }),
    }).catch(() => {});
  };

  return (
    <header className="sticky top-0 z-30 h-14 bg-white border-b border-[#E2E8F0] px-4 sm:px-6 flex items-center justify-between gap-3">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileSidebar}
          aria-label="Open navigation menu"
          className="lg:hidden p-2 -ml-2 rounded-md text-[#475569] hover:text-[#0F172A] hover:bg-[#F1F5F9]"
        >
          <Menu className="w-5 h-5" />
        </button>

        <div className="hidden sm:flex items-center gap-2 text-xs text-[#64748B] truncate">
          <span className="font-semibold text-[#0F172A]">Shantipuram Workshop</span>
          <span>•</span>
          <span>Prayagraj</span>
        </div>
      </div>

      <div className="flex items-center gap-2 sm:gap-3 shrink-0">
        {/* Live Notification Bell */}
        <div className="relative" ref={panelRef}>
          <button
            type="button"
            onClick={() => setOpen((o) => !o)}
            aria-label={`Notifications (${unreadCount} unread)`}
            aria-expanded={open}
            className="relative inline-flex items-center justify-center h-9 w-9 rounded-md border border-[#E2E8F0] bg-white hover:bg-[#F8FAFC] text-[#334155] transition-colors cursor-pointer"
          >
            <Bell className="w-4 h-4" aria-hidden="true" />
            {(unreadCount > 0 || pendingCount > 0) && (
              <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#EA580C] text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                {unreadCount > 0 ? (unreadCount > 99 ? '99+' : unreadCount) : pendingCount}
              </span>
            )}
          </button>

          {open && (
            <div className="absolute right-0 mt-2 w-80 sm:w-96 rounded-lg border border-[#CBD5E1] bg-white shadow-lg z-50 overflow-hidden">
              <div className="flex items-center justify-between px-3.5 py-2.5 border-b border-[#E2E8F0] bg-[#F8FAFC]">
                <span className="text-xs font-bold text-[#0F172A]">
                  Notifications ({unreadCount} unread{pendingCount > 0 ? ` · ${pendingCount} approvals` : ''})
                </span>
                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={() => void markAllRead()}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#EA580C] hover:underline cursor-pointer"
                  >
                    <CheckCheck className="w-3.5 h-3.5" aria-hidden="true" />
                    Mark all read
                  </button>
                )}
              </div>
              <div className="max-h-80 overflow-y-auto divide-y divide-[#E2E8F0]">
                {latest.length === 0 ? (
                  <p className="p-4 text-xs text-[#64748B] text-center">No notifications yet.</p>
                ) : (
                  latest.slice(0, 8).map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => void markReadAndOpen(item)}
                      className={`w-full text-left px-3.5 py-2.5 hover:bg-[#F8FAFC] transition-colors cursor-pointer ${
                        item.isRead ? 'bg-white' : 'bg-[#FFF7ED]/60'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-[#EA580C]">
                          {item.eventType.replace(/_/g, ' ')}
                        </span>
                        {!item.isRead && (
                          <span className="h-2 w-2 rounded-full bg-[#EA580C] shrink-0" />
                        )}
                      </div>
                      <p className="text-xs text-[#0F172A] mt-0.5 line-clamp-2">{item.message}</p>
                    </button>
                  ))
                )}
              </div>
              <div className="border-t border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2 text-center">
                <Link
                  href="/dashboard/notifications"
                  onClick={() => setOpen(false)}
                  className="text-xs font-semibold text-[#0F172A] hover:text-[#EA580C]"
                >
                  Open Notification Center &amp; Pending Approvals &rarr;
                </Link>
              </div>
            </div>
          )}
        </div>

        <Badge variant={isAdmin ? 'orange' : 'info'} className="gap-1.5 py-1 px-2.5">
          {isAdmin ? (
            <ShieldCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          ) : (
            <UserCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          )}
          <span className="hidden xs:inline">{isAdmin ? 'Admin (Owner)' : 'Manager (Supervisor)'}</span>
          <span className="xs:hidden">{isAdmin ? 'Admin' : 'Manager'}</span>
        </Badge>

        {user && (
          <span className="hidden md:inline text-xs font-medium text-[#334155] truncate max-w-[160px]">
            {user.fullName}
          </span>
        )}

        <button
          type="button"
          onClick={logout}
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-[#E2E8F0] bg-white hover:bg-[#F8FAFC] text-xs font-medium text-[#334155] transition-colors cursor-pointer"
        >
          <ArrowLeftRight className="w-3.5 h-3.5 text-[#64748B]" aria-hidden="true" />
          <span className="hidden sm:inline">Switch Account</span>
        </button>

        <Link
          href="/"
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-medium text-[#64748B] hover:text-[#0F172A] hover:bg-[#F1F5F9] transition-colors"
        >
          <span className="hidden sm:inline">Public Site</span>
          <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
        </Link>
      </div>
    </header>
  );
}
