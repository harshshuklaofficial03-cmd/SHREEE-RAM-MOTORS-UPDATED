import { requirePageAuth } from '@/lib/auth/session';
import { PERMISSIONS, hasPermission } from '@/lib/auth/permissions';
import { redirect } from 'next/navigation';
import { CounterSaleClient } from '@/components/dashboard/views/counter-sale-client';

export const dynamic = 'force-dynamic';

export default async function CounterSalePage() {
  const session = await requirePageAuth({ requiredPermission: PERMISSIONS.INVOICES_GENERATE });
  if (![PERMISSIONS.INVENTORY_AVAILABILITY_READ, PERMISSIONS.INVENTORY_CONSUME, PERMISSIONS.PAYMENTS_COLLECT]
    .every(permission => hasPermission(session.role, permission, session.permissions))) {
    redirect('/dashboard/invoices?denied=1');
  }
  return <CounterSaleClient canAuthorizeCredit={session.role === 'OWNER'} />;
}
