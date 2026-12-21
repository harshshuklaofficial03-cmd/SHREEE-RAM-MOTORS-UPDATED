import React from 'react';
import { requirePageAuth } from '@/lib/auth/session';
import { PERMISSIONS } from '@/lib/auth/permissions';
import { InvoicesClient } from '@/components/dashboard/views/invoices-client';

export const dynamic = 'force-dynamic';

export default async function DashboardInvoicesPage() {
  await requirePageAuth({
    allowedRoles: ['OWNER', 'SUPERVISOR'],
    requiredPermission: PERMISSIONS.INVOICES_GENERATE,
  });
  return <InvoicesClient />;
}
