import { requirePageAuth } from '@/lib/auth/session';
import { NotificationsClient } from '@/components/dashboard/views/notifications-client';

export const dynamic = 'force-dynamic';

export default async function NotificationsPage() {
  await requirePageAuth();
  return <NotificationsClient />;
}
