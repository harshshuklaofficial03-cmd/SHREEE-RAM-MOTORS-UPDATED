'use client';

import React from 'react';
import Link from 'next/link';
import { Menu, ShieldCheck, UserCheck, ExternalLink, ArrowLeftRight } from 'lucide-react';
import { useRole } from '@/components/dashboard/role-context';
import { Badge } from '@/components/ui/badge';

export function DashboardHeader({
  onOpenMobileSidebar,
}: {
  onOpenMobileSidebar: () => void;
}) {
  const { user, isAdmin, logout } = useRole();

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
