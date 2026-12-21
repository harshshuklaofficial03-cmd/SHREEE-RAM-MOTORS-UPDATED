import React from 'react';
import { requirePageAuth } from '@/lib/auth/session';
import { PERMISSIONS } from '@/lib/auth/permissions';
import { InventoryClient } from '@/components/dashboard/views/inventory-client';

export const dynamic = 'force-dynamic';

export default async function DashboardInventoryPage() {
  await requirePageAuth({
    allowedRoles: ['OWNER', 'SUPERVISOR'],
    requiredPermission: PERMISSIONS.INVENTORY_AVAILABILITY_READ,
  });
  return <InventoryClient />;
}
