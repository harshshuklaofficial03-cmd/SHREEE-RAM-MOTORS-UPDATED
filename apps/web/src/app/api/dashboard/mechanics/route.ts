import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth/session';
import { PERMISSIONS } from '@/lib/auth/permissions';
import { toApiErrorResponse } from '@/lib/db/mongodb';
import { addInternalMechanic, listMechanics, recordAuditLog } from '@/lib/services/workshop-store';
import {
  apiValidationError,
  collectFieldError,
  validateIndianMobile,
  validateMeaningfulName,
  validateMeaningfulText,
} from '@/lib/validation';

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

  const nameRes = validateMeaningfulName(body.fullName, {
    labelEn: 'Technician name',
    minLen: 2,
    maxLen: 100,
  });
  const specRes = validateMeaningfulText(body.specialization, {
    labelEn: 'Specialization',
    minLen: 2,
    maxLen: 120,
    minLetters: 2,
  });
  const phoneRes = validateIndianMobile(body.phone, { required: false, labelEn: 'mobile number' });
  const assignedBay =
    typeof body.assignedBay === 'string' && body.assignedBay.trim()
      ? body.assignedBay.trim().slice(0, 80)
      : 'Bay 1 (Mechanical Lift)';

  const fieldErrors: Record<string, string> = {};
  collectFieldError(fieldErrors, 'fullName', nameRes);
  collectFieldError(fieldErrors, 'specialization', specRes);
  collectFieldError(fieldErrors, 'phone', phoneRes);
  if (Object.keys(fieldErrors).length > 0) {
    return apiValidationError(fieldErrors);
  }

  const fullName = nameRes.value;
  const specialization = specRes.value;
  const phone = phoneRes.value;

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
