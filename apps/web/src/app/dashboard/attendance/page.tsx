import { requirePageAuth } from '@/lib/auth/session';
import { AttendanceClient } from '@/components/dashboard/views/attendance-client';

export const dynamic = 'force-dynamic';

export default async function AttendancePage() {
  const session = await requirePageAuth();
  return <AttendanceClient isAdmin={session.role === 'OWNER'} />;
}
