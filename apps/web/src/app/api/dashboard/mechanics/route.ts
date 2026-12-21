import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth/session';
import { PERMISSIONS } from '@/lib/auth/permissions';
import { toApiErrorResponse } from '@/lib/db/mongodb';
import { addInternalMechanic, listMechanics, recordAuditLog } from '@/lib/services/workshop-store';

/**
 * Internal Workshop Mechanics Roster (NO login credentials or authentication created).
 */
export async function GET() {
  const auth = await requireAuth(['OWNER', 'SUPERVISOR'], PERMISSIONS.MECHANICS_ASSIGN);
  if ('errorResponse' in auth) return auth.errorResponse;

  try {
    const items = await listMechanics();
    return NextResponse.json({
      success: true,
      data: { items, total: items.length },
      error: null,
    });
  } catch (err: unknown) {
    return toApiErrorResponse(err, 'Failed to load mechanics roster');
  }
}

export async function POST(request: NextRequest) {
  const auth = await requireAuth(['OWNER', 'SUPERVISOR'], PERMISSIONS.MECHANICS_ASSIGN);
  if ('errorResponse' in auth) return auth.errorResponse;

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { success: false, data: null, error: { code: 'INVALID_JSON', message: 'Invalid JSON body' } },
      { status: 400 },
    );
  }

  const fullName = typeof body.fullName === 'string' ? body.fullName.trim() : '';
  const specialization = typeof body.specialization === 'string' ? body.specialization.trim() : '';
  const phone = typeof body.phone === 'string' ? body.phone.trim() : '';
  const assignedBay =
    typeof body.assignedBay === 'string' && body.assignedBay.trim()
      ? body.assignedBay.trim()
      : 'Bay 1 (Mechanical Lift)';

  if (!fullName || !specialization) {
    return NextResponse.json(
      {
        success: false,
        data: null,
        error: { code: 'VALIDATION_FAILED', message: 'Mechanic name and specialization are required' },
      },
      { status: 400 },
    );
  }

  try {
    const created = await addInternalMechanic({
      fullName,
      specialization,
      phone,
      assignedBay,
    });

    await recordAuditLog({
      actor: auth.session,
      action: 'INTERNAL_MECHANIC_ADDED',
      resourceType: 'Mechanic',
      resourceId: created.id,
      summary: `Added internal technician ${created.fullName} (${created.specialization}) without login access.`,
    });

    return NextResponse.json({ success: true, data: created, error: null }, { status: 201 });
  } catch (err: unknown) {
    return toApiErrorResponse(err, 'Failed to add internal mechanic');
  }
}
