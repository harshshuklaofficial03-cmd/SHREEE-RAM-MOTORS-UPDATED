'use client';

import React, { useState, Suspense } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { ShieldAlert, X } from 'lucide-react';
import { RoleProvider, AuthenticatedStaffUser } from '@/components/dashboard/role-context';
import { DashboardSidebar } from '@/components/layout/dashboard-sidebar';
import { DashboardHeader } from '@/components/layout/dashboard-header';

function AccessDeniedBanner() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const denied = searchParams.get('denied') === '1';

  if (!denied) return null;

  return (
    <div
      role="alert"
      className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 flex items-start justify-between gap-3 text-xs text-red-900"
    >
      <div className="flex items-start gap-2.5">
        <ShieldAlert className="w-4 h-4 text-red-700 shrink-0 mt-0.5" aria-hidden="true" />
        <div>
          <p className="font-bold text-red-900">Restricted Admin Route Blocked</p>
          <p className="mt-0.5 text-red-800">
            Admin Console, financial profitability, supplier payments, staff salaries, permission
            controls, tax settings, and audit logs require Admin (Owner) privileges.
          </p>
        </div>
      </div>
      <button
        type="button"
        onClick={() => router.replace(pathname)}
        aria-label="Dismiss notice"
        className="text-red-700 hover:text-red-900 p-1 rounded"
      >
        <X className="w-4 h-4" />
      </button>
    </div>
  );
}

export function DashboardShell({
  initialUser,
  children,
}: {
  initialUser: AuthenticatedStaffUser | null;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const isLoginRoute =
    pathname === '/dashboard/login' ||
    pathname === '/admin/login' ||
    pathname === '/supervisor/login';

  if (isLoginRoute) {
    return <RoleProvider initialUser={initialUser}>{children}</RoleProvider>;
  }

  return (
    <RoleProvider initialUser={initialUser}>
      <div className="min-h-screen bg-[#F8FAFC] flex">
        <DashboardSidebar
          isOpen={sidebarOpen}
          onClose={() => setSidebarOpen(false)}
        />
        <div className="flex-1 flex flex-col min-w-0">
          <DashboardHeader onOpenMobileSidebar={() => setSidebarOpen(true)} />
          <main className="flex-1 p-4 sm:p-6 max-w-[1440px] w-full mx-auto">
            <Suspense fallback={null}>
              <AccessDeniedBanner />
            </Suspense>
            {children}
          </main>
        </div>
      </div>
    </RoleProvider>
  );
}
