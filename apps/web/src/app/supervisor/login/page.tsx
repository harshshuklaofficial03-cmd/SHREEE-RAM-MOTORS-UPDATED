import { StaffLoginPage } from '@/components/dashboard/staff-login-page';

export const dynamic = 'force-dynamic';

export default function SupervisorLoginPage() {
  return <StaffLoginPage portal="SUPERVISOR" />;
}
