import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth/session';
import { PERMISSIONS } from '@/lib/auth/permissions';
import { toApiErrorResponse } from '@/lib/db/mongodb';
import {
  getBusinessSettings,
  recordAuditLog,
  updateBusinessSettings,
} from '@/lib/services/workshop-store';
import {
  apiValidationError,
  collectFieldError,
  validateEmailAddress,
  validateGoogleReviewUrl,
  validateGstinFormat,
  validateMeaningfulName,
  validateMeaningfulText,
} from '@/lib/validation';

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
  const fieldErrors: Record<string, string> = {};

  if (body.workshopName !== undefined) {
    const res = validateMeaningfulName(body.workshopName, { labelEn: 'Workshop name', minLen: 2, maxLen: 120 });
    collectFieldError(fieldErrors, 'workshopName', res);
    if (res.valid) updates.workshopName = res.value;
  }
  if (body.address !== undefined) {
    const res = validateMeaningfulText(body.address, { labelEn: 'Address', minLen: 5, maxLen: 300, minLetters: 2 });
    collectFieldError(fieldErrors, 'address', res);
    if (res.valid) updates.address = res.value;
  }
  if (body.email !== undefined) {
    const res = validateEmailAddress(body.email, { required: false });
    collectFieldError(fieldErrors, 'email', res);
    if (res.valid) updates.email = res.value;
  }
  if (body.phone !== undefined) {
    const cleanPhone = typeof body.phone === 'string' ? body.phone.trim() : '';
    if (cleanPhone && (!/^[\d\s+\-()]{8,20}$/.test(cleanPhone) || cleanPhone.replace(/\D/g, '').length < 8)) {
      fieldErrors.phone = 'Enter a valid workshop contact phone number.';
    } else {
      updates.phone = cleanPhone;
    }
  }
  if (typeof body.operatingHours === 'string') {
    if (!body.operatingHours.trim()) fieldErrors.operatingHours = 'Operating hours cannot be empty.';
    else updates.operatingHours = body.operatingHours.trim().slice(0, 120);
  }
  if (typeof body.fridayNote === 'string') {
    updates.fridayNote = body.fridayNote.trim().slice(0, 200);
  }
  if (typeof body.invoicePrefix === 'string') {
    const prefix = body.invoicePrefix.trim().toUpperCase();
    if (!prefix || prefix.length > 20 || !/^[A-Z0-9\-/]+$/.test(prefix)) {
      fieldErrors.invoicePrefix = 'Invoice prefix must be 1–20 alphanumeric characters or hyphens.';
    } else {
      updates.invoicePrefix = prefix;
    }
  }
  if (typeof body.invoiceTerms === 'string') {
    updates.invoiceTerms = body.invoiceTerms.trim().slice(0, 1000);
  }
  if (body.googleReviewUrl !== undefined) {
    const grRes = validateGoogleReviewUrl(body.googleReviewUrl);
    collectFieldError(fieldErrors, 'googleReviewUrl', grRes);
    if (grRes.valid) updates.googleReviewUrl = grRes.value;
  }

  if (body.gstEnabled !== undefined) {
    if (typeof body.gstEnabled !== 'boolean') fieldErrors.gstEnabled = 'Invalid GST enabled toggle.';
    else updates.gstEnabled = body.gstEnabled;
  }
  if (body.gstRatePercent !== undefined) {
    if (typeof body.gstRatePercent !== 'number' || !Number.isFinite(body.gstRatePercent) || body.gstRatePercent < 0 || body.gstRatePercent > 28) {
      fieldErrors.gstRatePercent = 'GST rate must be between 0% and 28%.';
    } else {
      updates.gstRatePercent = body.gstRatePercent;
    }
  }
  if (body.gstin !== undefined) {
    const gstRes = validateGstinFormat(body.gstin, { required: body.gstEnabled === true });
    collectFieldError(fieldErrors, 'gstin', gstRes);
    if (gstRes.valid) updates.gstin = gstRes.value;
  }
  if (body.managerMaxDiscountPercent !== undefined) {
    if (
      typeof body.managerMaxDiscountPercent !== 'number' ||
      !Number.isFinite(body.managerMaxDiscountPercent) ||
      body.managerMaxDiscountPercent < 0 ||
      body.managerMaxDiscountPercent > 100
    ) {
      fieldErrors.managerMaxDiscountPercent = 'Max Manager discount percentage must be between 0 and 100.';
    } else {
      updates.managerMaxDiscountPercent = body.managerMaxDiscountPercent;
    }
  }
  if (body.managerMaxDiscountPaise !== undefined) {
    if (
      typeof body.managerMaxDiscountPaise !== 'number' ||
      !Number.isSafeInteger(body.managerMaxDiscountPaise) ||
      body.managerMaxDiscountPaise < 0 ||
      body.managerMaxDiscountPaise > 100000000
    ) {
      fieldErrors.managerMaxDiscountPaise = 'Max flat discount cap must be non-negative.';
    } else {
      updates.managerMaxDiscountPaise = body.managerMaxDiscountPaise;
    }
  }
  if (Array.isArray(body.servicePricing)) {
    for (const item of body.servicePricing) {
      const price = (item as { basePricePaise?: unknown })?.basePricePaise;
      if (typeof price !== 'number' || !Number.isSafeInteger(price) || price < 0 || price > 100000000) {
        fieldErrors.servicePricing = 'All service base prices must be valid non-negative amounts.';
        break;
      }
    }
    if (!fieldErrors.servicePricing) updates.servicePricing = body.servicePricing;
  }

  if (Object.keys(fieldErrors).length > 0) {
    return apiValidationError(fieldErrors);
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
