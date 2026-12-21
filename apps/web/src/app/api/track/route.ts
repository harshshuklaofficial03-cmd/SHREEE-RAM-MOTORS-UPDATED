import { NextRequest, NextResponse } from 'next/server';
import {
  connectToDatabase,
  requireStorageMode,
  toApiErrorResponse,
} from '@/lib/db/mongodb';
import { BookingModel } from '@/lib/db/models/booking.model';
import { CustomerModel } from '@/lib/db/models/customer.model';
import { JobCardModel } from '@/lib/db/models/job-card.model';
import { VehicleModel } from '@/lib/db/models/vehicle.model';
import { EstimateModel } from '@/lib/db/models/estimate.model';
import { InvoiceModel } from '@/lib/db/models/invoice.model';
void CustomerModel;
import {
  getBusinessSettings,
  getDemoStore,
  recordAuditLog,
} from '@/lib/services/workshop-store';
import type { WorkshopBookingDto, WorkshopJobCardDto } from '@/lib/domain-types';
import { checkRateLimit, getClientIp, rateLimitResponse } from '@/lib/rate-limit';

function getServiceIntervalConfig(serviceCategory?: string, carModel?: string): { months: number; km: number } {
  const cat = (serviceCategory || '').toLowerCase();
  const model = (carModel || '').toLowerCase();
  if (cat.includes('ac') || cat.includes('battery') || cat.includes('electrical')) {
    return { months: 12, km: 15000 };
  }
  if (model.includes('diesel') || model.includes('bolero') || model.includes('innova') || model.includes('ertiga')) {
    return { months: 6, km: 7500 };
  }
  return { months: 6, km: 10000 };
}

async function getVehicleServiceHistoryAndReminder(
  registrationNumber: string,
  phoneDigits: string,
  serviceCategory?: string,
  carModel?: string,
) {
  const normReg = normalizeLookup(registrationNumber);
  if (!normReg) return { serviceHistory: [], nextServiceDue: null };

  const allJobs = await JobCardModel.find({})
    .sort({ createdAt: -1 })
    .limit(50)
    .lean();
  const customerJobs = allJobs.filter(
    (j) =>
      normalizeLookup(j.registrationNumber || '') === normReg &&
      phonesMatch(j.customerPhone || '', phoneDigits),
  );

  if (customerJobs.length === 0) {
    return { serviceHistory: [], nextServiceDue: null };
  }

  const jobIds = customerJobs.map((j) => j._id);
  const invoices = await InvoiceModel.find({
    jobCardId: { $in: jobIds },
    status: { $in: ['issued', 'paid', 'overdue'] },
  }).lean();
  const invByJob = new Map(invoices.map((i) => [String(i.jobCardId), i]));

  const serviceHistory = customerJobs.map((j) => {
    const inv = invByJob.get(j._id.toString());
    const replacedParts = (inv?.items || [])
      .filter((item) => !item.isLabor)
      .map((item) => item.description)
      .filter(Boolean);
    return {
      jobCardNumber: j.jobCardNumber,
      status: j.status,
      date: (j.updatedAt || j.createdAt || new Date()).toISOString().slice(0, 10),
      odometerKm: j.odometerIn || null,
      replacedParts,
      invoiceNumber: inv?.invoiceNumber || null,
    };
  });

  const latest = customerJobs.find((j) => j.status === 'delivered' || j.status === 'completed') || customerJobs[0];
  const interval = getServiceIntervalConfig(serviceCategory, carModel);
  const baseDate = new Date(latest?.updatedAt || latest?.createdAt || new Date());
  baseDate.setMonth(baseDate.getMonth() + interval.months);
  const nextServiceDue = {
    dueDate: baseDate.toISOString().slice(0, 10),
    dueOdometerKm: latest?.odometerIn ? latest.odometerIn + interval.km : null,
  };

  return { serviceHistory, nextServiceDue };
}

function normalizeLookup(value: string): string {
  return value.replace(/[^A-Z0-9]/gi, '').toUpperCase();
}

function phonesMatch(storedPhone: string, inputDigitsRaw: string): boolean {
  const stored10 = storedPhone.replace(/\D/g, '').slice(-10);
  const inputDigits = inputDigitsRaw.replace(/\D/g, '');
  if (!stored10 || inputDigits.length < 4) return false;
  if (inputDigits.length >= 10) {
    return stored10 === inputDigits.slice(-10);
  }
  return stored10.slice(-4) === inputDigits.slice(-4);
}

const JOB_DB_STATUS_TO_KEY: Record<string, string> = {
  created: 'DRAFT',
  diagnosis: 'INSPECTION',
  waiting_for_parts: 'WAITING_PARTS',
  in_progress: 'IN_PROGRESS',
  quality_check: 'QUALITY_CHECK',
  completed: 'READY_FOR_DELIVERY',
  delivered: 'COMPLETED',
};

const JOB_STATUS_META: Record<
  string,
  {
    stageIndex: number;
    statusEn: string;
    statusHi: string;
    descEn: string;
    descHi: string;
  }
> = {
  DRAFT: {
    stageIndex: 0,
    statusEn: 'Job Card Created',
    statusHi: 'जॉब कार्ड बन गया है',
    descEn: 'Your vehicle has arrived at the workshop and initial entry is recorded.',
    descHi: 'आपकी गाड़ी वर्कशॉप में आ चुकी है और शुरुआती एंट्री हो गई है।',
  },
  INSPECTION: {
    stageIndex: 1,
    statusEn: 'Vehicle Inspection',
    statusHi: 'गाड़ी की जांच जारी है',
    descEn: 'Our team is checking the vehicle and preparing inspection notes & estimate.',
    descHi: 'हमारी टीम गाड़ी की जांच कर रही है और खर्च का एस्टीमेट तैयार कर रही है।',
  },
  WAITING_PARTS: {
    stageIndex: 2,
    statusEn: 'Estimate / Parts Sourcing',
    statusHi: 'एस्टीमेट या पार्ट्स का इंतज़ार',
    descEn: 'Waiting for your estimate approval or genuine spare part arrival for your model.',
    descHi: 'आपकी एस्टीमेट मंजूरी या गाड़ी के सही स्पेयर पार्ट का इंतज़ार किया जा रहा है।',
  },
  IN_PROGRESS: {
    stageIndex: 3,
    statusEn: 'Servicing In Progress',
    statusHi: 'गाड़ी पर काम चल रहा है',
    descEn: 'Approved maintenance or repair work is currently underway in our bay.',
    descHi: 'आपकी गाड़ी में सर्विस और रिपेयर का काम अभी जारी है।',
  },
  QUALITY_CHECK: {
    stageIndex: 4,
    statusEn: 'Quality Check & Test Drive',
    statusHi: 'क्वालिटी चेक और ट्रायल ड्राइव',
    descEn: 'Repair work is complete; final safety check and test drive are underway.',
    descHi: 'काम पूरा हो चुका है; अब गाड़ी की फाइनल जांच और ट्रायल टेस्ट हो रहा है।',
  },
  READY_FOR_DELIVERY: {
    stageIndex: 5,
    statusEn: 'Ready for Pickup',
    statusHi: 'गाड़ी डिलीवरी के लिए तैयार है',
    descEn: 'Your vehicle is inspected and ready for pickup at our Shantipuram workshop.',
    descHi: 'आपकी गाड़ी तैयार है। आप शांतिपुरम वर्कशॉप से गाड़ी ले जा सकते हैं।',
  },
  COMPLETED: {
    stageIndex: 5,
    statusEn: 'Service Completed',
    statusHi: 'सर्विस पूरी हो चुकी है',
    descEn: 'Vehicle servicing and handover have been completed.',
    descHi: 'गाड़ी की सर्विस और डिलीवरी पूरी हो चुकी है।',
  },
};

const BOOKING_STATUS_META: Record<
  string,
  {
    stageIndex: number;
    statusEn: string;
    statusHi: string;
    descEn: string;
    descHi: string;
  }
> = {
  PENDING: {
    stageIndex: 0,
    statusEn: 'Booking Request Received',
    statusHi: 'बुकिंग प्राप्त हो गई है',
    descEn: 'Your slot request is registered. Our workshop desk will confirm your visit shortly.',
    descHi: 'आपकी बुकिंग दर्ज हो गई है। हमारे वर्कशॉप से जल्द समय कन्फर्म किया जाएगा।',
  },
  CONFIRMED: {
    stageIndex: 0,
    statusEn: 'Appointment Confirmed',
    statusHi: 'बुकिंग कन्फर्म है',
    descEn: 'Your bay slot is reserved. Please bring your car at your scheduled time.',
    descHi: 'आपका सर्विस स्लॉट तय है। कृपया तय समय पर अपनी गाड़ी लेकर वर्कशॉप आएं।',
  },
  IN_PROGRESS: JOB_STATUS_META.IN_PROGRESS!,
  COMPLETED: JOB_STATUS_META.COMPLETED!,
  CANCELLED: {
    stageIndex: 0,
    statusEn: 'Booking Cancelled',
    statusHi: 'बुकिंग रद्द की गई',
    descEn: 'This appointment was cancelled. You can schedule a new slot anytime.',
    descHi: 'यह अपॉइंटमेंट रद्द हो चुकी है। आप कभी भी नई बुकिंग कर सकते हैं।',
  },
};

function sanitizeBayLabel(raw?: string | null): string {
  if (!raw) return 'Service Bay';
  return raw.split('(')[0]?.trim() || 'Service Bay';
}

function formatDemoJobCardDto(
  jc: WorkshopJobCardDto,
  gstEnabled: boolean,
  gstRatePercent: number,
) {
  const statusKey = jc.status.toUpperCase();
  const meta = JOB_STATUS_META[statusKey] || JOB_STATUS_META.INSPECTION!;

  const partsTotalPaise = jc.partsUsed.reduce(
    (sum, p) => sum + p.unitPricePaise * p.quantity,
    0,
  );
  const laborTotalPaise = jc.laborItems.reduce((sum, l) => sum + l.amountPaise, 0);
  const subtotal = partsTotalPaise + laborTotalPaise;
  const gstPaise = gstEnabled ? Math.round(subtotal * (gstRatePercent / 100)) : 0;

  return {
    recordType: 'JOB_CARD' as const,
    referenceCode: jc.cardNumber,
    vehicleNumber: jc.registrationNumber,
    carModel: jc.carModel,
    status: statusKey,
    stageIndex: meta.stageIndex,
    statusEn: meta.statusEn,
    statusHi: meta.statusHi,
    descEn: meta.descEn,
    descHi: meta.descHi,
    estimatedCompletion: jc.estimatedCompletion || '',
    bayLabel: sanitizeBayLabel(jc.bayNumber),
    odometerIn: jc.odometerIn,
    complaintSummary: jc.complaintNotes,
    inspectionSummary: jc.diagnosisNotes,
    estimateStatus: jc.estimateStatus || 'none',
    estimateSummary:
      subtotal > 0
        ? {
            partsTotalPaise,
            laborTotalPaise,
            gstRatePercent: gstEnabled ? gstRatePercent : 0,
            gstPaise,
            grandTotalPaise: subtotal + gstPaise,
            lineItems: [
              ...jc.partsUsed.map((p) => ({
                name: p.name,
                kind: 'part' as const,
                quantityOrHours: `${p.quantity}`,
                amountPaise: p.unitPricePaise * p.quantity,
              })),
              ...jc.laborItems.map((l) => ({
                name: l.description,
                kind: 'labor' as const,
                quantityOrHours: `${l.hours} hr`,
                amountPaise: l.amountPaise,
              })),
            ],
          }
        : null,
  };
}

function formatBookingDto(bk: WorkshopBookingDto) {
  const statusKey = bk.status.toUpperCase();
  const meta = BOOKING_STATUS_META[statusKey] || BOOKING_STATUS_META.PENDING!;

  return {
    recordType: 'BOOKING' as const,
    referenceCode: bk.bookingCode,
    vehicleNumber: bk.registrationNumber,
    carModel: bk.carModel,
    status: statusKey,
    stageIndex: meta.stageIndex,
    statusEn: meta.statusEn,
    statusHi: meta.statusHi,
    descEn: meta.descEn,
    descHi: meta.descHi,
    preferredDate: bk.preferredDate,
    preferredTimeSlot: bk.preferredTimeSlot,
    serviceCategory: bk.serviceCategory,
    estimateStatus: 'none' as const,
    estimateSummary: null,
  };
}

export async function POST(request: NextRequest) {
  const clientIp = getClientIp(request);
  const rate = checkRateLimit({
    key: `public:track:${clientIp}`,
    limit: 30,
    windowMs: 5 * 60 * 1000,
  });
  if (!rate.allowed) {
    return rateLimitResponse(
      rate.retryAfterSeconds,
      'Too many status lookup attempts. Please wait a few minutes before trying again.',
    );
  }

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { success: false, data: null, error: { code: 'INVALID_JSON', message: 'Invalid request body' } },
      { status: 400 },
    );
  }

  const rawCode = typeof body.code === 'string' ? body.code.trim() : '';
  const rawPhone = typeof body.phone === 'string' ? body.phone.trim() : '';
  const action = typeof body.action === 'string' ? body.action.toUpperCase() : 'LOOKUP';

  const cleanCode = normalizeLookup(rawCode);
  const phoneDigits = rawPhone.replace(/\D/g, '');

  if (cleanCode.length < 3 || phoneDigits.length < 4) {
    return NextResponse.json(
      {
        success: false,
        data: null,
        error: {
          code: 'VERIFICATION_REQUIRED',
          message:
            'Enter your Reference/Vehicle number and at least the last 4 digits of your registered mobile number.',
        },
      },
      { status: 400 },
    );
  }

  try {
    const mode = await requireStorageMode();
    const settings = await getBusinessSettings();

    if (mode === 'mongodb') {
      await connectToDatabase();

      // 1. Lookup matching JobCard via jobCardNumber or Vehicle registrationNumber
      const vehicleDocs = await VehicleModel.find()
        .select('_id registrationNumber make model')
        .lean();
      const matchingVehicle = vehicleDocs.find(
        (v) => normalizeLookup(v.registrationNumber) === cleanCode,
      );

      const jcCandidates = await JobCardModel.find(
        matchingVehicle
          ? {
              $or: [
                { jobCardNumber: rawCode.toUpperCase() },
                { registrationNumber: matchingVehicle.registrationNumber },
                { vehicleId: matchingVehicle._id },
              ],
            }
          : {},
      )
        .populate('customerId', 'phone')
        .populate('vehicleId', 'registrationNumber make model')
        .sort({ createdAt: -1 })
        .limit(50);

      const mongoJobCard = jcCandidates.find((jc) => {
        const vehObj = jc.vehicleId as unknown as { registrationNumber?: string } | null;
        const regMatch =
          normalizeLookup(jc.registrationNumber || vehObj?.registrationNumber || '') === cleanCode;
        const cardMatch = normalizeLookup(jc.jobCardNumber) === cleanCode;
        if (!regMatch && !cardMatch) return false;
        const custPhone =
          (jc.customerId as unknown as { phone?: string } | null)?.phone ||
          jc.customerPhone ||
          '';
        return phonesMatch(custPhone, phoneDigits);
      });

      if (mongoJobCard) {
        const vehicleObj = mongoJobCard.vehicleId as unknown as {
          registrationNumber?: string;
          make?: string;
          model?: string;
        } | null;

        const estimateDoc = await EstimateModel.findOne({ jobCardId: mongoJobCard._id }).sort({
          createdAt: -1,
        });

        if (action === 'APPROVE_ESTIMATE' || action === 'REJECT_ESTIMATE') {
          return NextResponse.json({ success: false, error: {
            code: 'APPROVAL_LINK_REQUIRED', message: 'Use the approval link for the current repair estimate.',
          } }, { status: 409 });
        }

        const statusKey = JOB_DB_STATUS_TO_KEY[mongoJobCard.status] || mongoJobCard.status.toUpperCase();
        const meta = JOB_STATUS_META[statusKey] || JOB_STATUS_META.INSPECTION!;
        const quote = estimateDoc && estimateDoc.status !== 'draft' ? estimateDoc : null;
        const partsTotalPaise = quote?.items.filter(i => !i.isLabor).reduce((sum, i) => sum + i.quantity * i.unitPricePaise, 0) || 0;
        const laborTotalPaise = quote?.items.filter(i => i.isLabor).reduce((sum, i) => sum + i.quantity * i.unitPricePaise, 0) || 0;

        return NextResponse.json({
          success: true,
          data: {
            recordType: 'JOB_CARD',
            referenceCode: mongoJobCard.jobCardNumber,
            vehicleNumber:
              vehicleObj?.registrationNumber || mongoJobCard.registrationNumber || cleanCode,
            carModel:
              mongoJobCard.carModel ||
              `${vehicleObj?.make || ''} ${vehicleObj?.model || ''}`.trim() ||
              'Car',
            status: statusKey,
            stageIndex: meta.stageIndex,
            statusEn: meta.statusEn,
            statusHi: meta.statusHi,
            descEn: meta.descEn,
            descHi: meta.descHi,
            estimatedCompletion:
              mongoJobCard.estimatedCompletionLabel ||
              (mongoJobCard.estimatedCompletion
                ? mongoJobCard.estimatedCompletion.toISOString().slice(0, 10)
                : ''),
            bayLabel: sanitizeBayLabel(mongoJobCard.bayNumber),
            odometerIn: mongoJobCard.odometerIn,
            complaintSummary: mongoJobCard.complaintNotes || '',
            inspectionSummary: mongoJobCard.diagnosisNotes || '',
            estimateStatus: quote?.status || 'none',
            approvalLinkRequired: true,
            estimateSummary: quote ? {
              partsTotalPaise, laborTotalPaise,
              discountPaise: quote.discountPaise || 0,
              gstRatePercent: quote.gstRatePercent ?? (settings.gstEnabled ? settings.gstRatePercent : 0),
              gstPaise: quote.taxAmountPaise, grandTotalPaise: quote.totalAmountPaise,
              lineItems: quote.items.map(item => ({
                name: item.description, kind: item.isLabor ? 'labor' : 'part',
                quantityOrHours: String(item.hours || item.quantity),
                amountPaise: item.quantity * item.unitPricePaise,
              })),
            } : null,
          },
          error: null,
        });
      }

      // 2. Fallback to Booking lookup inside MongoDB
      const bookingDocs = await BookingModel.find()
        .sort({ createdAt: -1 })
        .limit(100)
        .lean();
      const matchedMongoBooking = bookingDocs.find(
        (b) =>
          (normalizeLookup(b.bookingCode) === cleanCode ||
            normalizeLookup(b.registrationNumber) === cleanCode) &&
          phonesMatch(b.customerPhone, phoneDigits),
      );

      if (matchedMongoBooking) {
        const mapped: WorkshopBookingDto = {
          id: matchedMongoBooking._id.toString(),
          bookingCode: matchedMongoBooking.bookingCode,
          customerName: matchedMongoBooking.customerName,
          customerPhone: matchedMongoBooking.customerPhone,
          registrationNumber: matchedMongoBooking.registrationNumber,
          carModel: matchedMongoBooking.carModel,
          serviceCategory: matchedMongoBooking.serviceCategory,
          preferredDate: matchedMongoBooking.preferredDate,
          preferredTimeSlot: matchedMongoBooking.preferredTimeSlot,
          notes: matchedMongoBooking.notes || '',
          status: matchedMongoBooking.status.toUpperCase() as WorkshopBookingDto['status'],
          createdAt: (matchedMongoBooking.createdAt || new Date()).toISOString(),
        };
        const history = await getVehicleServiceHistoryAndReminder(
          matchedMongoBooking.registrationNumber,
          phoneDigits,
        );
        return NextResponse.json({
          success: true,
          data: {
            ...formatBookingDto(mapped),
            ...history,
          },
          error: null,
        });
      }

      return NextResponse.json(
        {
          success: false,
          data: null,
          error: {
            code: 'RECORD_NOT_FOUND',
            message: 'No matching service record verified for this reference and mobile number.',
          },
        },
        { status: 404 },
      );
    }

    // Explicit development demo mode only
    const store = getDemoStore();
    const matchedJobCard = store.jobCards.find(
      (jc) =>
        (normalizeLookup(jc.cardNumber) === cleanCode ||
          normalizeLookup(jc.registrationNumber) === cleanCode) &&
        phonesMatch(jc.customerPhone, phoneDigits),
    );

    if (matchedJobCard) {
      if (
        (action === 'APPROVE_ESTIMATE' || action === 'REJECT_ESTIMATE') &&
        matchedJobCard.estimateStatus === 'sent'
      ) {
        matchedJobCard.estimateStatus =
          action === 'APPROVE_ESTIMATE' ? 'approved' : 'rejected';

        await recordAuditLog({
          actor: {
            userId: 'customer-self-service',
            email: 'customer-track@shreerammotors.in',
            fullName: 'Verified Customer',
            role: 'SUPERVISOR',
          },
          action:
            action === 'APPROVE_ESTIMATE'
              ? 'CUSTOMER_ESTIMATE_APPROVED'
              : 'CUSTOMER_ESTIMATE_REJECTED',
          resourceType: 'JobCard',
          resourceId: matchedJobCard.cardNumber,
          summary: `Customer verified via mobile digits ${phoneDigits.slice(-4)} and ${
            action === 'APPROVE_ESTIMATE' ? 'approved' : 'declined'
          } estimate on ${matchedJobCard.cardNumber}.`,
        });
      }

      return NextResponse.json({
        success: true,
        data: formatDemoJobCardDto(
          matchedJobCard,
          settings.gstEnabled,
          settings.gstRatePercent,
        ),
        error: null,
      });
    }

    const matchedBooking = store.bookings.find(
      (b) =>
        (normalizeLookup(b.bookingCode) === cleanCode ||
          normalizeLookup(b.registrationNumber) === cleanCode) &&
        phonesMatch(b.customerPhone, phoneDigits),
    );

    if (matchedBooking) {
      return NextResponse.json({
        success: true,
        data: formatBookingDto(matchedBooking),
        error: null,
      });
    }

    return NextResponse.json(
      {
        success: false,
        data: null,
        error: {
          code: 'RECORD_NOT_FOUND',
          message: 'No matching service record verified for this reference and mobile number.',
        },
      },
      { status: 404 },
    );
  } catch (err: unknown) {
    return toApiErrorResponse(err, 'Failed to track service status');
  }
}
