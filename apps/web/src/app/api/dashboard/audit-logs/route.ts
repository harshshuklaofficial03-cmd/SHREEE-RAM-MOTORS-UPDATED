import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth/session';
import { PERMISSIONS } from '@/lib/auth/permissions';
import { toApiErrorResponse } from '@/lib/db/mongodb';
import { queryAuditLogs } from '@/lib/services/workshop-store';

/**
 * Strictly Admin (OWNER) only — Audit logs and Manager activity monitoring.
 */
export async function GET(request: NextRequest) {
  const auth = await requireAuth(['OWNER'], PERMISSIONS.AUDIT_LOGS_READ);
  if ('errorResponse' in auth) return auth.errorResponse;

  const url = new URL(request.url);
  const roleFilter = url.searchParams.get('role')?.toUpperCase();
  const category = url.searchParams.get('category')?.toLowerCase() || 'all';
  const q = url.searchParams.get('q')?.trim() || '';
  const from = url.searchParams.get('from')?.trim() || undefined;
  const to = url.searchParams.get('to')?.trim() || undefined;
  const limit = Math.min(300, Math.max(10, Number(url.searchParams.get('limit')) || 100));

  try {
    const items = await queryAuditLogs({
      role: roleFilter,
      category,
      q,
      from,
      to,
      limit,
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
