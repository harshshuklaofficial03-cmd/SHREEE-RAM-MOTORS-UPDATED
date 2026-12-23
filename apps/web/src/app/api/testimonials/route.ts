import { NextResponse } from 'next/server';
import { toApiErrorResponse } from '@/lib/db/mongodb';
import { listPublicTestimonials } from '@/lib/services/feedback';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const items = await listPublicTestimonials(6);
    return NextResponse.json(
      { success: true, data: { items }, error: null },
      { headers: { 'Cache-Control': 'no-store' } },
    );
  } catch (error) {
    return toApiErrorResponse(error, 'Failed to load testimonials');
  }
}
