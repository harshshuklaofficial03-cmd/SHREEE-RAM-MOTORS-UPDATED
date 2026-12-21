import React from 'react';
import { requirePageAuth } from '@/lib/auth/session';
import { PERMISSIONS } from '@/lib/auth/permissions';
import { SettingsClient } from '@/components/dashboard/views/settings-client';

export const dynamic = 'force-dynamic';

export default async function DashboardSettingsPage() {
  await requirePageAuth({
    allowedRoles: ['OWNER'],
    requiredPermission: PERMISSIONS.BUSINESS_SETTINGS_MANAGE,
  });
  return <SettingsClient />;
}
