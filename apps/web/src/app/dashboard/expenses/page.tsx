import React from 'react';
import { requirePageAuth } from '@/lib/auth/session';
import { PERMISSIONS } from '@/lib/auth/permissions';
import { ExpensesClient } from '@/components/dashboard/views/expenses-client';

export const dynamic = 'force-dynamic';

export default async function DashboardExpensesPage() {
  await requirePageAuth({
    allowedRoles: ['OWNER'],
    requiredPermission: PERMISSIONS.FINANCE_PROFITABILITY_READ,
  });
  return <ExpensesClient />;
}
