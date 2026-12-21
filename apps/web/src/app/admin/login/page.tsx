import { StaffLoginPage } from '@/components/dashboard/staff-login-page';

export const dynamic = 'force-dynamic';

export default function AdminLoginPage() {
  return <StaffLoginPage portal="OWNER" />;
}
