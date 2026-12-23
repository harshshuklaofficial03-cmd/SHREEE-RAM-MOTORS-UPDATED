import { requirePageAuth } from '@/lib/auth/session';
import { FeedbackClient } from '@/components/dashboard/views/feedback-client';

export const dynamic = 'force-dynamic';

export default async function FeedbackDashboardPage() {
  await requirePageAuth({
    allowedRoles: ['OWNER'],
    loginPath: '/admin/login',
    deniedPath: '/supervisor?denied=1',
  });

  return <FeedbackClient />;
}
