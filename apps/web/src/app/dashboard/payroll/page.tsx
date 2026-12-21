import { redirect } from 'next/navigation';
import { requirePageAuth } from '@/lib/auth/session';
import { PayrollClient } from '@/components/dashboard/views/payroll-client';

export const dynamic = 'force-dynamic';

export default async function PayrollPage() {
  const session = await requirePageAuth();
  if (session.role !== 'OWNER') {
    redirect('/dashboard?denied=1');
  }
  return <PayrollClient />;
}
