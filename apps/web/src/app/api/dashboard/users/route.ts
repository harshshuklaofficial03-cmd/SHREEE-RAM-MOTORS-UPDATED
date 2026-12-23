import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth/session';
import { MANAGER_CONFIGURABLE_PERMISSIONS, PERMISSIONS } from '@/lib/auth/permissions';
import { toApiErrorResponse } from '@/lib/db/mongodb';
import {
  createManagerAccount,
  listStaffAccounts,
  recordAuditLog,
  updateManagerAccount,
} from '@/lib/services/workshop-store';
import {
  apiValidationError,
  collectFieldError,
  validateEmailAddress,
  validateIndianMobile,
  validateMeaningfulName,
} from '@/lib/validation';

/**
 * Strictly Admin (OWNER) only — Manager account creation & permission management.
 */
export async function GET() {
  const auth = await requireAuth(['OWNER'], PERMISSIONS.USERS_PERMISSIONS_MANAGE);
  if ('errorResponse' in auth) return auth.errorResponse;

  try {
    const users = await listStaffAccounts();
    return NextResponse.json({
      success: true,
      data: {
        items: users,
        availablePermissions: MANAGER_CONFIGURABLE_PERMISSIONS,
      },
      error: null,
    });
  } catch (err: unknown) {
    return toApiErrorResponse(err, 'Failed to load team accounts');
  }
}

export async function POST(request: NextRequest) {
  const auth = await requireAuth(['OWNER'], PERMISSIONS.USERS_PERMISSIONS_MANAGE);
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

  const nameRes = validateMeaningfulName(body.fullName, { labelEn: 'Full name', minLen: 2, maxLen: 100 });
  const emailRes = validateEmailAddress(body.email, { required: true });
  const phoneRes = validateIndianMobile(body.phone, { required: true });
  const password = typeof body.password === 'string' ? body.password : '';
  const permissions = Array.isArray(body.permissions)
    ? body.permissions.filter((p): p is string => typeof p === 'string')
    : undefined;

  const fieldErrors: Record<string, string> = {};
  collectFieldError(fieldErrors, 'fullName', nameRes);
  collectFieldError(fieldErrors, 'email', emailRes);
  collectFieldError(fieldErrors, 'phone', phoneRes);
  if (!password.trim() || password.length < 8 || password.length > 128) {
    fieldErrors.password = 'Temporary password must be between 8 and 128 characters.';
  }
  if (Object.keys(fieldErrors).length > 0) {
    return apiValidationError(fieldErrors);
  }

  const fullName = nameRes.value;
  const email = emailRes.value;
  const phone = phoneRes.value;

  try {
    const created = await createManagerAccount({
      fullName,
      email,
      phone,
      password,
      permissions,
      createdBy: auth.session,
    });

    if (!created.user) {
      return NextResponse.json(
        {
          success: false,
          data: null,
          error: {
            code: created.errorCode || 'CREATE_FAILED',
            message: created.errorMessage || 'Unable to create Manager account',
          },
        },
        { status: created.errorCode === 'DUPLICATE_EMAIL' ? 409 : 400 },
      );
    }

    await recordAuditLog({
      actor: auth.session,
      action: 'MANAGER_ACCOUNT_CREATED',
      resourceType: 'User',
      resourceId: created.user.id,
      summary: `Admin created Manager account ${created.user.fullName} (${created.user.email}).`,
    });

    return NextResponse.json({ success: true, data: created.user, error: null }, { status: 201 });
  } catch (err: unknown) {
    return toApiErrorResponse(err, 'Failed to create Manager account');
  }
}

export async function PATCH(request: NextRequest) {
  const auth = await requireAuth(['OWNER'], PERMISSIONS.USERS_PERMISSIONS_MANAGE);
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

  const userId = typeof body.userId === 'string' ? body.userId : '';
  if (!userId) {
    return NextResponse.json(
      { success: false, data: null, error: { code: 'VALIDATION_FAILED', message: 'userId is required' } },
      { status: 400 },
    );
  }

  const isActive = typeof body.isActive === 'boolean' ? body.isActive : undefined;
  const permissions = Array.isArray(body.permissions)
    ? body.permissions.filter((p): p is string => typeof p === 'string')
    : undefined;

  try {
    const updated = await updateManagerAccount({ userId, isActive, permissions });
    if (!updated.user) {
      return NextResponse.json(
        {
          success: false,
          data: null,
          error: {
            code: updated.errorCode || 'UPDATE_FAILED',
            message: updated.errorMessage || 'Failed to update Manager account',
          },
        },
        { status: updated.errorCode === 'NOT_FOUND' ? 404 : 400 },
      );
    }

    await recordAuditLog({
      actor: auth.session,
      action: 'MANAGER_PERMISSIONS_UPDATED',
      resourceType: 'User',
      resourceId: updated.user.id,
      summary: `Admin updated ${updated.user.fullName} (Active: ${updated.user.isActive}, Permissions: ${updated.user.permissions.length}).`,
    });

    return NextResponse.json({ success: true, data: updated.user, error: null });
  } catch (err: unknown) {
    return toApiErrorResponse(err, 'Failed to update Manager account');
  }
}
