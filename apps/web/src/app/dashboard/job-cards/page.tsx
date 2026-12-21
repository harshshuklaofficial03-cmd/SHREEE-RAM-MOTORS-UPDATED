import React from 'react';
import { requirePageAuth } from '@/lib/auth/session';
import { PERMISSIONS } from '@/lib/auth/permissions';
import { JobCardsClient } from '@/components/dashboard/views/job-cards-client';

export const dynamic = 'force-dynamic';

export default async function DashboardJobCardsPage() {
  await requirePageAuth({
    allowedRoles: ['OWNER', 'SUPERVISOR'],
    requiredPermission: PERMISSIONS.JOB_CARDS_MANAGE,
  });
  return <JobCardsClient />;
}
