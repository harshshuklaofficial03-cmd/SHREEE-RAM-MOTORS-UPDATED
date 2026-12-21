import { requirePageAuth } from '@/lib/auth/session';
import { PERMISSIONS } from '@/lib/auth/permissions';
import { StockHistoryClient } from '@/components/dashboard/views/stock-history-client';

export const dynamic = 'force-dynamic';
export default async function StockHistoryPage({ searchParams }: { searchParams: { sku?: string } }) {
  await requirePageAuth({ allowedRoles: ['OWNER', 'SUPERVISOR'], requiredPermission: PERMISSIONS.INVENTORY_AVAILABILITY_READ });
  return <StockHistoryClient initialSku={typeof searchParams.sku === 'string' ? searchParams.sku.slice(0, 100) : ''} />;
}
