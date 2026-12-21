import React from 'react';
import { requirePageAuth } from '@/lib/auth/session';
import { PERMISSIONS } from '@/lib/auth/permissions';
import { PaymentsClient } from '@/components/dashboard/views/payments-client';

export const dynamic = 'force-dynamic';

export default async function DashboardPaymentsPage() {
  await requirePageAuth({
    allowedRoles: ['OWNER', 'SUPERVISOR'],
    requiredPermission: PERMISSIONS.PAYMENTS_COLLECT,
  });
  return <PaymentsClient />;
}
