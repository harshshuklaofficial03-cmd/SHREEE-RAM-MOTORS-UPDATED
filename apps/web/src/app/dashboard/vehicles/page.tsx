import React from 'react';
import { requirePageAuth } from '@/lib/auth/session';
import { PERMISSIONS } from '@/lib/auth/permissions';
import { VehiclesClient } from '@/components/dashboard/views/vehicles-client';

export const dynamic = 'force-dynamic';

export default async function DashboardVehiclesPage() {
  await requirePageAuth({
    allowedRoles: ['OWNER', 'SUPERVISOR'],
    requiredPermission: PERMISSIONS.VEHICLES_MANAGE,
  });
  return <VehiclesClient />;
}
