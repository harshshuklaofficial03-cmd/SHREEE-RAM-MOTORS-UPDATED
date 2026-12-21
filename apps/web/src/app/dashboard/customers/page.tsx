import React from 'react';
import { requirePageAuth } from '@/lib/auth/session';
import { PERMISSIONS } from '@/lib/auth/permissions';
import { CustomersClient } from '@/components/dashboard/views/customers-client';

export const dynamic = 'force-dynamic';

export default async function DashboardCustomersPage() {
  await requirePageAuth({
    allowedRoles: ['OWNER', 'SUPERVISOR'],
    requiredPermission: PERMISSIONS.CUSTOMERS_MANAGE,
  });
  return <CustomersClient />;
}
