import { redirect } from 'next/navigation';
import { DashboardLoginForm, type LoginPortal } from './login-form';
import { getServerSession } from '@/lib/auth/session';
import { isDemoModeEnabled } from '@/lib/db/mongodb';

export async function StaffLoginPage({ portal }: { portal: LoginPortal }) {
  const session = await getServerSession();
  if (session) {
    if (portal === 'OWNER' && session.role !== 'OWNER') redirect('/supervisor?denied=1');
    redirect(portal === 'SUPERVISOR' || session.role !== 'OWNER' ? '/supervisor' : '/admin');
  }
  return <DashboardLoginForm isDemoMode={isDemoModeEnabled()} portal={portal} />;
}
