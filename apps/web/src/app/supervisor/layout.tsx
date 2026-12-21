import React from 'react';
import { getServerSession } from '@/lib/auth/session';
import { getEffectivePermissions } from '@/lib/auth/permissions';
import { DashboardShell } from '@/components/layout/dashboard-shell';
import type { AuthenticatedStaffUser } from '@/components/dashboard/role-context';

export const dynamic = 'force-dynamic';

export default async function SupervisorLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getServerSession();

  const initialUser: AuthenticatedStaffUser | null = session
    ? {
        userId: session.userId,
        email: session.email,
        fullName: session.fullName,
        role: session.role,
        permissions: getEffectivePermissions(session.role, session.permissions),
      }
    : null;

  return <DashboardShell initialUser={initialUser}>{children}</DashboardShell>;
}
