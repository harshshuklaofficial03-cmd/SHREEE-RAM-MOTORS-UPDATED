import React from 'react';
import { requirePageAuth } from '@/lib/auth/session';
import { PERMISSIONS } from '@/lib/auth/permissions';
import { ReportsClient } from '@/components/dashboard/views/reports-client';

export const dynamic = 'force-dynamic';

export default async function DashboardReportsPage() {
  await requirePageAuth({
    allowedRoles: ['OWNER', 'SUPERVISOR'],
    requiredPermission: PERMISSIONS.REPORTS_DAILY_OPS_READ,
  });
  return <ReportsClient />;
}
