import { notFound, redirect } from 'next/navigation';
import { requirePageAuth } from '@/lib/auth/session';

export const dynamic = 'force-dynamic';

const SUPERVISOR_OPERATIONAL_SECTIONS = new Set([
  'bookings',
  'customers',
  'vehicles',
  'job-cards',
  'inventory',
  'invoices',
  'payments',
  'reports',
]);

const ADMIN_ONLY_SECTIONS = new Set([
  'expenses',
  'team',
  'settings',
  'audit-logs',
]);

export default async function SupervisorSectionRedirectPage({
  params,
}: {
  params: { section: string };
}) {
  const session = await requirePageAuth({
    allowedRoles: ['OWNER', 'SUPERVISOR'],
    loginPath: '/supervisor/login',
    deniedPath: '/supervisor?denied=1',
  });

  if (ADMIN_ONLY_SECTIONS.has(params.section)) {
    if (session.role === 'OWNER') {
      redirect(`/dashboard/${params.section}`);
    }
    redirect('/supervisor?denied=1');
  }

  if (!SUPERVISOR_OPERATIONAL_SECTIONS.has(params.section)) {
    notFound();
  }

  redirect(`/dashboard/${params.section}`);
}
