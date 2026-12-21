import React from 'react';
import { requirePageAuth } from '@/lib/auth/session';
import { OverviewClient } from '@/components/dashboard/views/overview-client';

export const dynamic = 'force-dynamic';

export default async function AdminDashboardPage() {
  await requirePageAuth({
    allowedRoles: ['OWNER'],
    loginPath: '/admin/login',
    deniedPath: '/supervisor?denied=1',
  });
  return <OverviewClient />;
}
