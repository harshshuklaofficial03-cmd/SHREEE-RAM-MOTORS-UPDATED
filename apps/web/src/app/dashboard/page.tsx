import React from 'react';
import { requirePageAuth } from '@/lib/auth/session';
import { OverviewClient } from '@/components/dashboard/views/overview-client';

export const dynamic = 'force-dynamic';

export default async function DashboardOverviewPage() {
  await requirePageAuth({ allowedRoles: ['OWNER', 'SUPERVISOR'] });
  return <OverviewClient />;
}
