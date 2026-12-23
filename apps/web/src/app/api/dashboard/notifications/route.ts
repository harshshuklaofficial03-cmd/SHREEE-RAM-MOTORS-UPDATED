import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth/session';
import { toApiErrorResponse } from '@/lib/db/mongodb';
import {
  dispatchNotification,
  listNotifications,
  markNotificationsRead,
  retryNotification,
} from '@/lib/services/notifications';

export async function GET(request: NextRequest) {
  const auth = await requireAuth(['OWNER', 'SUPERVISOR']);
  if ('errorResponse' in auth) return auth.errorResponse;
  try {
    const summaryOnly = request.nextUrl.searchParams.get('summary') === '1';
    const data = await listNotifications(auth.session.role, { summaryOnly });
    return NextResponse.json({ success: true, data }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (err) {
    return toApiErrorResponse(err, 'Failed to load notifications');
  }
}

export async function POST(request: NextRequest) {
  const auth = await requireAuth(['OWNER', 'SUPERVISOR']);
  if ('errorResponse' in auth) return auth.errorResponse;
  const body = await request.json().catch(() => null);
  if (!body || typeof body !== 'object') {
    return NextResponse.json(
      { success: false, data: null, error: { code: 'INVALID_JSON', message: 'Invalid notification payload' } },
      { status: 400 },
    );
  }

  try {
    const action = body.action;
    if (action === 'markRead') {
      await markNotificationsRead(auth.session.role, body.id);
      return NextResponse.json({ success: true });
    }
    if (action === 'markAllRead') {
      await markNotificationsRead(auth.session.role);
      return NextResponse.json({ success: true });
    }
    if (action === 'retry' && body.id) {
      const data = await retryNotification(body.id);
      if (!data) {
        return NextResponse.json(
          { success: false, data: null, error: { code: 'NOT_FOUND', message: 'Notification not found' } },
          { status: 404 },
        );
      }
      return NextResponse.json({ success: true, data });
    }
    if (action === 'dispatch') {
      if (!body.recipientPhone || !body.eventType) {
        return NextResponse.json(
          { success: false, data: null, error: { code: 'VALIDATION_FAILED', message: 'recipientPhone and eventType are required' } },
          { status: 400 },
        );
      }
      const data = await dispatchNotification({
        eventType: body.eventType,
        channel: body.channel === 'SMS' ? 'SMS' : 'WHATSAPP',
        recipientPhone: body.recipientPhone,
        recipientName: body.recipientName,
        referenceCode: body.referenceCode,
        trackingUrl: body.trackingUrl,
        targetHref: body.targetHref,
        customMessage: body.customMessage,
        consentGiven: body.consentGiven !== false,
        createdByUserId: auth.session.userId,
        mockMode: Boolean(body.mockMode),
      });
      return NextResponse.json({ success: true, data }, { status: 201 });
    }

    return NextResponse.json(
      { success: false, data: null, error: { code: 'UNKNOWN_ACTION', message: 'Unknown notification action' } },
      { status: 400 },
    );
  } catch (err) {
    return toApiErrorResponse(err, 'Notification action failed');
  }
}
