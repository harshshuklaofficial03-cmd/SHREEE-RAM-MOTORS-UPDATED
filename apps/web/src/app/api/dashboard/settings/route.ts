import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth/session';
import { PERMISSIONS } from '@/lib/auth/permissions';
import { toApiErrorResponse } from '@/lib/db/mongodb';
import {
  getBusinessSettings,
  recordAuditLog,
  updateBusinessSettings,
} from '@/lib/services/workshop-store';

/**
 * Strictly Admin (OWNER) only — Business settings, tax/GST invoice configuration,
 * service pricing configuration, and Manager discount thresholds.
 */
export async function GET() {
  const auth = await requireAuth(['OWNER'], PERMISSIONS.BUSINESS_SETTINGS_MANAGE);
  if ('errorResponse' in auth) return auth.errorResponse;

  try {
    const settings = await getBusinessSettings();
    return NextResponse.json({
      success: true,
      data: settings,
      error: null,
    });
  } catch (err: unknown) {
    return toApiErrorResponse(err, 'Failed to load business settings');
  }
}

export async function PATCH(request: NextRequest) {
  const auth = await requireAuth(['OWNER'], PERMISSIONS.BUSINESS_SETTINGS_MANAGE);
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

  const updates: Record<string, unknown> = {};
  const stringKeys = [
    'workshopName',
    'address',
    'phone',
    'email',
    'operatingHours',
    'fridayNote',
    'gstin',
    'invoicePrefix',
    'invoiceTerms',
  ] as const;

  for (const key of stringKeys) {
    if (typeof body[key] === 'string') {
      updates[key] = body[key];
    }
  }

  if (typeof body.gstEnabled === 'boolean') updates.gstEnabled = body.gstEnabled;
  if (typeof body.gstRatePercent === 'number') updates.gstRatePercent = body.gstRatePercent;
  if (typeof body.managerMaxDiscountPercent === 'number') {
    updates.managerMaxDiscountPercent = body.managerMaxDiscountPercent;
  }
  if (typeof body.managerMaxDiscountPaise === 'number') {
    updates.managerMaxDiscountPaise = body.managerMaxDiscountPaise;
  }
  if (Array.isArray(body.servicePricing)) {
    updates.servicePricing = body.servicePricing;
  }

  try {
    const next = await updateBusinessSettings(updates, auth.session.userId);

    await recordAuditLog({
      actor: auth.session,
      action: 'BUSINESS_SETTINGS_UPDATED',
      resourceType: 'BusinessSettings',
      summary: `Admin updated workshop configuration (GST ${next.gstRatePercent}%, Manager discount cap ${next.managerMaxDiscountPercent}% / ₹${Math.round(
        next.managerMaxDiscountPaise / 100,
      )}).`,
    });

    return NextResponse.json({
      success: true,
      data: next,
      error: null,
    });
  } catch (err: unknown) {
    return toApiErrorResponse(err, 'Failed to update business settings');
  }
}
