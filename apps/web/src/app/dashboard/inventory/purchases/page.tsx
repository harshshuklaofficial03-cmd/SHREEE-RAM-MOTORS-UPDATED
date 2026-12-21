import { requirePageAuth } from '@/lib/auth/session';
import { PERMISSIONS } from '@/lib/auth/permissions';
import { SupplierPurchasesClient } from '@/components/dashboard/views/supplier-purchases-client';

export const dynamic = 'force-dynamic';

export default async function SupplierPurchasesPage() {
  await requirePageAuth({
    allowedRoles: ['OWNER'], requiredPermission: PERMISSIONS.SUPPLIER_PAYMENTS_MANAGE,
  });
  return <SupplierPurchasesClient />;
}
