import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth/session';
import { PERMISSIONS } from '@/lib/auth/permissions';
import { requireStorageMode, toApiErrorResponse } from '@/lib/db/mongodb';
import { CustomerModel } from '@/lib/db/models/customer.model';
import { VehicleModel } from '@/lib/db/models/vehicle.model';
import { getDemoStore } from '@/lib/services/workshop-store';
import { normalizePhone10 } from '@/lib/services/workshop-data';

export async function POST(request: NextRequest) {
  const auth = await requireAuth(['OWNER', 'SUPERVISOR'], PERMISSIONS.BOOKINGS_MANAGE);
  if ('errorResponse' in auth) return auth.errorResponse;
  const body = await request.json().catch(() => null);
  const digits = typeof body?.phone === 'string' ? body.phone.replace(/[() +\-]/g, '') : '';
  if (!/^(?:91)?[6-9]\d{9}$/.test(digits)) {
    return NextResponse.json({ success: false, error: { message: 'Enter a complete Indian mobile number' } }, { status: 400 });
  }
  const phone = normalizePhone10(digits);
  try {
    let data = null;
    if (await requireStorageMode() === 'mongodb') {
      const customer = await CustomerModel.findOne({ phone }).select('fullName phone').lean();
      if (customer) {
        const docs = await VehicleModel.find({ customerId: customer._id }).select('registrationNumber make model').sort({ registrationNumber: 1 }).lean();
        data = { name: customer.fullName, phone, vehicles: docs.map(v => ({
          registrationNumber: v.registrationNumber, carModel: v.model.toLowerCase().startsWith(v.make.toLowerCase()) ? v.model : [v.make, v.model].join(' '),
        })) };
      }
    } else {
      const store = getDemoStore();
      const customer = store.customers.find(c => normalizePhone10(c.phone) === phone);
      const bookings = store.bookings.filter(b => normalizePhone10(b.customerPhone) === phone);
      const name = customer?.name || bookings[0]?.customerName;
      if (name) {
        const vehicles = new Map<string, string>();
        for (const booking of bookings) vehicles.set(booking.registrationNumber, booking.carModel);
        for (const vehicle of store.vehicles.filter(v => normalizePhone10(v.ownerPhone) === phone)) {
          vehicles.set(vehicle.registrationNumber, [vehicle.make, vehicle.model].join(' '));
        }
        data = { name, phone, vehicles: Array.from(vehicles, ([registrationNumber, carModel]) => ({ registrationNumber, carModel })) };
      }
    }
    return NextResponse.json({ success: true, data }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (err) {
    return toApiErrorResponse(err, 'Customer lookup failed');
  }
}
