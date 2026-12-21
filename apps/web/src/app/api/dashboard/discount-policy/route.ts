import { NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth/session';
import { PERMISSIONS } from '@/lib/auth/permissions';
import { toApiErrorResponse } from '@/lib/db/mongodb';
import { getBusinessSettings } from '@/lib/services/workshop-store';

/**
 * Non-sensitive read-only discount cap & GST rate helper for invoice calculation UI.
 * Prevents Manager from needing access to /api/dashboard/settings.
 */
export async function GET() {
  const auth = await requireAuth(['OWNER', 'SUPERVISOR'], PERMISSIONS.INVOICES_GENERATE);
  if ('errorResponse' in auth) return auth.errorResponse;

  try {
    const settings = await getBusinessSettings();
    return NextResponse.json({
      success: true,
      data: {
        gstEnabled: settings.gstEnabled,
        gstRatePercent: settings.gstRatePercent,
        invoicePrefix: settings.invoicePrefix,
        managerMaxDiscountPercent: settings.managerMaxDiscountPercent,
        managerMaxDiscountPaise: settings.managerMaxDiscountPaise,
      },
      error: null,
    });
  } catch (err: unknown) {
    return toApiErrorResponse(err, 'Failed to load discount policy');
  }
}
