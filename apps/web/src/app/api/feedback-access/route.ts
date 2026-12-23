import { NextRequest, NextResponse } from 'next/server';
import { checkRateLimit, getClientIp, rateLimitResponse } from '@/lib/rate-limit';
import { toApiErrorResponse } from '@/lib/db/mongodb';
import {
  FeedbackValidationError,
  readFeedbackLinkAccess,
  submitCustomerFeedback,
} from '@/lib/services/feedback';
import { WorkshopOperationError } from '@/lib/services/workshop-data';

const HEADERS = { 'Cache-Control': 'no-store' };

export async function POST(request: NextRequest) {
  const limit = checkRateLimit({
    key: 'feedback-access:' + getClientIp(request),
    limit: 30,
    windowMs: 60000,
  });
  if (!limit.allowed) {
    return rateLimitResponse(limit.retryAfterSeconds, 'Too many requests. Try again shortly.');
  }

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { success: false, data: null, error: { code: 'INVALID_JSON', message: 'Invalid request body' } },
      { status: 400, headers: HEADERS },
    );
  }

  const action = body?.action === 'SUBMIT' ? 'SUBMIT' : 'READ';
  const token = typeof body?.token === 'string' ? body.token : '';

  try {
    if (action === 'READ') {
      const data = await readFeedbackLinkAccess(token);
      return NextResponse.json({ success: true, data, error: null }, { headers: HEADERS });
    }

    const data = await submitCustomerFeedback({
      token,
      overallRating: body.overallRating,
      serviceQualityRating: body.serviceQualityRating,
      staffBehaviourRating: body.staffBehaviourRating,
      pricingRating: body.pricingRating,
      deliveryRating: body.deliveryRating,
      comment: body.comment,
      publicConsent: body.publicConsent,
      language: body.language,
    });
    return NextResponse.json({ success: true, data, error: null }, { status: 201, headers: HEADERS });
  } catch (error) {
    if (error instanceof FeedbackValidationError) {
      return NextResponse.json(
        {
          success: false,
          data: null,
          error: {
            code: 'VALIDATION_FAILED',
            message: error.message,
            fields: error.fields,
          },
        },
        { status: 400, headers: HEADERS },
      );
    }
    if (error instanceof WorkshopOperationError) {
      return NextResponse.json(
        {
          success: false,
          data: null,
          error: { code: error.code, message: error.message },
        },
        { status: error.status, headers: HEADERS },
      );
    }
    return toApiErrorResponse(error, 'Unable to process feedback request');
  }
}
