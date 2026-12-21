import { redirect } from 'next/navigation';
import { requirePageAuth } from '@/lib/auth/session';
import { FinanceClient } from '@/components/dashboard/views/finance-client';

export const dynamic = 'force-dynamic';

export default async function FinancePage() {
  const session = await requirePageAuth();
  if (session.role !== 'OWNER') {
    redirect('/dashboard?denied=1');
  }
  return <FinanceClient />;
}
