'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Activity,
  BarChart3,
  CalendarCheck2,
  Car,
  CreditCard,
  LayoutDashboard,
  LogOut,
  MessageSquareHeart,
  Package,
  Receipt,
  ShieldCheck,
  SlidersHorizontal,
  Users,
  Wallet,
  Wrench,
  X,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useRole } from '@/components/dashboard/role-context';
import { Permission, PERMISSIONS } from '@/lib/auth/permissions';

interface NavItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  permission?: Permission;
  adminOnly?: boolean;
}

export function DashboardSidebar({
  isOpen,
  onClose,
}: {
  isOpen: boolean;
  onClose: () => void;
}) {
  const pathname = usePathname();
  const { user, isAdmin, can, logout } = useRole();

  const overviewHref = isAdmin ? '/admin' : '/supervisor';

  const operationsNav: NavItem[] = [
    {
      label: isAdmin ? 'Business Overview' : 'Workshop Floor Today',
      href: overviewHref,
      icon: LayoutDashboard,
    },
    {
      label: 'Bookings & Walk-Ins',
      href: '/dashboard/bookings',
      icon: CalendarCheck2,
      permission: PERMISSIONS.BOOKINGS_MANAGE,
    },
    {
      label: 'Customers',
      href: '/dashboard/customers',
      icon: Users,
      permission: PERMISSIONS.CUSTOMERS_MANAGE,
    },
    {
      label: 'Vehicles Registry',
      href: '/dashboard/vehicles',
      icon: Car,
      permission: PERMISSIONS.VEHICLES_MANAGE,
    },
    {
      label: 'Digital Job Cards',
      href: '/dashboard/job-cards',
      icon: Wrench,
      permission: PERMISSIONS.JOB_CARDS_MANAGE,
    },
    {
      label: 'Spare Parts Stock',
      href: '/dashboard/inventory',
      icon: Package,
      permission: PERMISSIONS.INVENTORY_AVAILABILITY_READ,
    },
    {
      label: 'Billing & Invoices',
      href: '/dashboard/invoices',
      icon: Receipt,
      permission: PERMISSIONS.INVOICES_GENERATE,
    },
    {
      label: 'Payment Collection',
      href: '/dashboard/payments',
      icon: CreditCard,
      permission: PERMISSIONS.PAYMENTS_COLLECT,
    },
    {
      label: isAdmin ? 'Business Reports & P&L' : 'Daily Floor Reports',
      href: '/dashboard/reports',
      icon: BarChart3,
      permission: PERMISSIONS.REPORTS_DAILY_OPS_READ,
    },
  ];

  const adminNav: NavItem[] = [
    {
      label: 'Expenses, Vendors & Payroll',
      href: '/dashboard/expenses',
      icon: Wallet,
      adminOnly: true,
    },
    {
      label: 'Team & Permissions',
      href: '/dashboard/team',
      icon: ShieldCheck,
      adminOnly: true,
    },
    {
      label: 'Customer Feedback',
      href: '/dashboard/feedback',
      icon: MessageSquareHeart,
      adminOnly: true,
    },
    {
      label: 'Tax, Pricing & Settings',
      href: '/dashboard/settings',
      icon: SlidersHorizontal,
      adminOnly: true,
    },
    {
      label: 'Audit Logs & Activity',
      href: '/dashboard/audit-logs',
      icon: Activity,
      adminOnly: true,
    },
  ];

  const visibleOperations = operationsNav.filter(
    (item) => !item.permission || can(item.permission),
  );

  const renderLink = (item: NavItem) => {
    const Icon = item.icon;
    const isActive =
      item.href === overviewHref
        ? pathname === '/admin' || pathname === '/supervisor' || pathname === '/dashboard'
        : pathname === item.href || pathname.startsWith(`${item.href}/`);

    return (
      <Link
        key={item.href}
        href={item.href}
        onClick={onClose}
        className={cn(
          'flex items-center gap-2.5 px-3 py-2 rounded-md text-xs font-medium transition-colors duration-150',
          isActive
            ? 'bg-[#EA580C] text-white font-semibold shadow-sm'
            : 'text-[#CBD5E1] hover:bg-[#1E293B] hover:text-white',
        )}
      >
        <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
        <span className="truncate">{item.label}</span>
      </Link>
    );
  };

  return (
    <>
      {isOpen && (
        <div
          className="fixed inset-0 bg-[#0F172A]/60 z-40 lg:hidden"
          onClick={onClose}
          aria-hidden="true"
        />
      )}

      <aside
        aria-label="Dashboard navigation"
        className={cn(
          'fixed lg:sticky top-0 left-0 z-50 h-screen w-64 bg-[#0F172A] text-white flex flex-col border-r border-[#1E293B] shrink-0 transition-transform duration-200',
          isOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0',
        )}
      >
        <div className="px-4 py-4 border-b border-[#1E293B] flex items-center justify-between gap-2">
          <Link href={overviewHref} className="min-w-0">
            <div className="text-sm font-extrabold tracking-tight text-white">
              SHREE RAM <span className="text-[#EA580C]">MOTORS</span>
            </div>
            <div className="text-[10px] uppercase tracking-widest text-[#94A3B8] mt-0.5">
              {isAdmin ? 'Owner Command Suite' : 'Manager Operations Desk'}
            </div>
          </Link>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close sidebar"
            className="lg:hidden p-1.5 rounded text-[#94A3B8] hover:text-white hover:bg-[#1E293B]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
          <div>
            <p className="px-3 mb-2 text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
              Workshop Operations
            </p>
            <div className="space-y-1">{visibleOperations.map(renderLink)}</div>
          </div>

          {isAdmin && (
            <div>
              <p className="px-3 mb-2 text-[10px] font-bold uppercase tracking-wider text-[#EA580C]">
                Owner Governance
              </p>
              <div className="space-y-1">{adminNav.map(renderLink)}</div>
            </div>
          )}
        </nav>

        <div className="p-3 border-t border-[#1E293B] space-y-2.5 bg-[#0B1120]">
          <div className="px-2.5 py-2 rounded-md bg-[#1E293B]/60 border border-[#334155]/60">
            <p className="text-xs font-semibold text-white truncate">
              {user?.fullName || 'Staff Member'}
            </p>
            <p className="text-[11px] text-[#94A3B8] mt-0.5">
              {isAdmin ? 'Admin (Owner) • Full Access' : 'Manager (Supervisor) • Ops Only'}
            </p>
          </div>
          <button
            type="button"
            onClick={logout}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-md text-xs font-medium text-[#CBD5E1] hover:bg-[#1E293B] hover:text-white transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
            Sign Out
          </button>
        </div>
      </aside>
    </>
  );
}
