import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth/session';
import { PERMISSIONS } from '@/lib/auth/permissions';
import { createSupplierPurchase, getSupplierAttachment, listSupplierPurchases, updateSupplierPurchase } from '@/lib/services/purchases';
import { WorkshopOperationError } from '@/lib/services/workshop-data';
import { MAX_PURCHASE_ATTACHMENT_BYTES } from '@/lib/purchase-types';

const maxAttachment = MAX_PURCHASE_ATTACHMENT_BYTES;
const authenticate = () => requireAuth(['OWNER'], PERMISSIONS.SUPPLIER_PAYMENTS_MANAGE);

function success(data: unknown, status = 200) {
  return NextResponse.json({ success: true, data }, { status, headers: { 'Cache-Control': 'no-store' } });
}

function failure(error: unknown) {
  if (error instanceof WorkshopOperationError) {
    return NextResponse.json({ success: false, error: { message: error.message, code: error.code } }, { status: error.status });
  }
  return NextResponse.json({ success: false, error: { message: 'Could not complete the purchase request' } }, { status: 503 });
}

export async function GET(request: NextRequest) {
  const auth = await authenticate();
  if ('errorResponse' in auth) return auth.errorResponse;
  try {
    const params = request.nextUrl.searchParams;
    const id = params.get('attachment');
    if (id) {
      const file = await getSupplierAttachment(id);
      const filename = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
      // Stream stored files, including older attachments above the new upload limit.
      const stream = new ReadableStream<Uint8Array>({
        start(controller) {
          for (let offset = 0; offset < file.data.length; offset += 64 * 1024) {
            controller.enqueue(Uint8Array.from(file.data.subarray(offset, offset + 64 * 1024)));
          }
          controller.close();
        },
      });
      return new NextResponse(stream, { headers: {
        'Content-Type': file.type, 'Content-Disposition': 'attachment; filename="' + filename + '"',
        'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'private, no-store',
      } });
    }
    const page = Math.max(1, Math.min(10000, Math.floor(Number(params.get('page'))) || 1));
    return success(await listSupplierPurchases(params.get('q')?.trim().slice(0, 120) || '', page));
  } catch (error) { return failure(error); }
}

export async function POST(request: NextRequest) {
  const auth = await authenticate();
  if ('errorResponse' in auth) return auth.errorResponse;
  try {
    if (Number(request.headers.get('content-length')) > maxAttachment + 128 * 1024) {
      throw new WorkshopOperationError(413, 'FILE_TOO_LARGE', 'Upload a file up to 4 MB');
    }
    const form = await request.formData().catch(() => null);
    const body = form?.get('purchase');
    if (typeof body !== 'string' || body.length > 64000) throw new WorkshopOperationError(400, 'INVALID_PURCHASE', 'Invalid purchase form');
    let input;
    try { input = JSON.parse(body); }
    catch { throw new WorkshopOperationError(400, 'INVALID_PURCHASE', 'Invalid purchase data'); }
    const file = form?.get('attachment');
    let attachment;
    if (file && typeof file !== 'string' && file.size) {
      if (file.size > maxAttachment) throw new WorkshopOperationError(413, 'FILE_TOO_LARGE', 'Upload a file up to 4 MB');
      const buffer = Buffer.from(await file.arrayBuffer());
      const signature = buffer.subarray(0, 12);
      let type = '';
      if (signature.subarray(0, 5).toString() === '%PDF-') type = 'application/pdf';
      else if (signature[0] === 255 && signature[1] === 216 && signature[2] === 255) type = 'image/jpeg';
      else if (signature.subarray(0, 8).toString('hex') === '89504e470d0a1a0a') type = 'image/png';
      else if (signature.subarray(0, 4).toString() === 'RIFF' && signature.subarray(8).toString() === 'WEBP') type = 'image/webp';
      if (!type) throw new WorkshopOperationError(415, 'INVALID_ATTACHMENT', 'Upload a PDF, JPEG, PNG or WebP file');
      const extension = type.split('/')[1];
      const name = (file.name.split(/[\/]/).pop() || 'invoice').replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 100);
      attachment = { name: (name.replace(/[.][^.]*$/, '') || 'invoice') + '.' + extension, type, buffer };
    }
    return success(await createSupplierPurchase(input, auth.session, attachment), 201);
  } catch (error) { return failure(error); }
}

export async function PATCH(request: NextRequest) {
  const auth = await authenticate();
  if ('errorResponse' in auth) return auth.errorResponse;
  const input = await request.json().catch(() => null);
  if (typeof input?.id !== 'string') return failure(new WorkshopOperationError(400, 'INVALID_ID', 'Purchase ID required'));
  try {
    return success(await updateSupplierPurchase(input.id, input, auth.session));
  } catch (error) { return failure(error); }
}
