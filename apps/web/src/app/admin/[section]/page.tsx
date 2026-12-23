import { notFound, redirect } from 'next/navigation';
import { requirePageAuth } from '@/lib/auth/session';

export const dynamic = 'force-dynamic';

const ADMIN_SECTIONS = new Set([
  'bookings',
  'customers',
  'vehicles',
  'job-cards',
  'inventory',
  'invoices',
  'payments',
  'reports',
  'expenses',
  'team',
  'feedback',
  'settings',
  'audit-logs',
]);

export default async function AdminSectionRedirectPage({
  params,
}: {
  params: { section: string };
}) {
  await requirePageAuth({
    allowedRoles: ['OWNER'],
    loginPath: '/admin/login',
    deniedPath: '/supervisor?denied=1',
  });

  if (!ADMIN_SECTIONS.has(params.section)) {
    notFound();
  }

  redirect(`/dashboard/${params.section}`);
}
