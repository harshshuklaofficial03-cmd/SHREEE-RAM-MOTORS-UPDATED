import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth/session';
import { PERMISSIONS } from '@/lib/auth/permissions';
import { toApiErrorResponse } from '@/lib/db/mongodb';
import { listAuditLogs } from '@/lib/services/workshop-store';

/**
 * Strictly Admin (OWNER) only — Audit logs and Manager activity monitoring.
 */
export async function GET(request: NextRequest) {
  const auth = await requireAuth(['OWNER'], PERMISSIONS.AUDIT_LOGS_READ);
  if ('errorResponse' in auth) return auth.errorResponse;

  const url = new URL(request.url);
  const roleFilter = url.searchParams.get('role')?.toUpperCase();
  const limit = Math.min(200, Math.max(10, Number(url.searchParams.get('limit')) || 100));

  try {
    const logs = await listAuditLogs(limit);
    const items = logs.filter((entry) => {
      if (roleFilter === 'OWNER' || roleFilter === 'SUPERVISOR') {
        return entry.actorRole === roleFilter;
      }
      return true;
    });

    return NextResponse.json({
      success: true,
      data: { items, total: items.length },
      error: null,
    });
  } catch (err: unknown) {
    return toApiErrorResponse(err, 'Failed to load audit logs');
  }
}
