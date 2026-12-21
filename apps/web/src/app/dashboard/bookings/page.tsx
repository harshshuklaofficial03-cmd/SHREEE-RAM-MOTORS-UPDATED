import React from 'react';
import { requirePageAuth } from '@/lib/auth/session';
import { PERMISSIONS } from '@/lib/auth/permissions';
import { BookingsClient } from '@/components/dashboard/views/bookings-client';

export const dynamic = 'force-dynamic';

export default async function DashboardBookingsPage() {
  await requirePageAuth({
    allowedRoles: ['OWNER', 'SUPERVISOR'],
    requiredPermission: PERMISSIONS.BOOKINGS_MANAGE,
  });
  return <BookingsClient />;
}
