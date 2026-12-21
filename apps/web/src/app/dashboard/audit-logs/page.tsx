import React from 'react';
import { requirePageAuth } from '@/lib/auth/session';
import { PERMISSIONS } from '@/lib/auth/permissions';
import { AuditLogsClient } from '@/components/dashboard/views/audit-logs-client';

export const dynamic = 'force-dynamic';

export default async function DashboardAuditLogsPage() {
  await requirePageAuth({
    allowedRoles: ['OWNER'],
    requiredPermission: PERMISSIONS.AUDIT_LOGS_READ,
  });
  return <AuditLogsClient />;
}
