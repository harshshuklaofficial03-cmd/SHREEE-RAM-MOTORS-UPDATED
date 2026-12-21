import React from 'react';
import { requirePageAuth } from '@/lib/auth/session';
import { PERMISSIONS } from '@/lib/auth/permissions';
import { TeamClient } from '@/components/dashboard/views/team-client';

export const dynamic = 'force-dynamic';

export default async function DashboardTeamPage() {
  await requirePageAuth({
    allowedRoles: ['OWNER'],
    requiredPermission: PERMISSIONS.USERS_PERMISSIONS_MANAGE,
  });
  return <TeamClient />;
}
