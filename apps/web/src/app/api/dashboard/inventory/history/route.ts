import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth/session';
import { PERMISSIONS } from '@/lib/auth/permissions';
import { listStockMovements } from '@/lib/services/purchases';
import { toApiErrorResponse } from '@/lib/db/mongodb';

export async function GET(request: NextRequest) {
  const auth = await requireAuth(['OWNER', 'SUPERVISOR'], PERMISSIONS.INVENTORY_AVAILABILITY_READ);
  if ('errorResponse' in auth) return auth.errorResponse;
  try {
    const params = request.nextUrl.searchParams;
    const page = Math.max(1, Math.min(10000, Math.floor(Number(params.get('page'))) || 1));
    const data = await listStockMovements(params.get('sku')?.trim().slice(0, 100) || '', page);
    return NextResponse.json({ success: true, data }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) { return toApiErrorResponse(error, 'Could not load stock history'); }
}
