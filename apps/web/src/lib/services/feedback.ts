import crypto from 'node:crypto';
import mongoose from 'mongoose';
import { connectToDatabase, requireStorageMode } from '@/lib/db/mongodb';
import {
  CustomerFeedbackModel,
  InvoiceModel,
  JobCardModel,
  type FeedbackResolutionStatus,
  type ICustomerFeedback,
} from '@/lib/db/models';
import type { SessionPayload } from '@/lib/auth/session';
import type {
  CustomerFeedbackDto,
  FeedbackLinkAccessDto,
  PublicTestimonialDto,
} from '@/lib/domain-types';
import {
  collectFieldError,
  validateMeaningfulText,
  validateStarRating,
  type ValidationLang,
} from '@/lib/validation';
import { notifyAdminLowRatingFeedback } from '@/lib/services/notifications';
import { getBusinessSettings, recordAuditLog } from '@/lib/services/workshop-store';
import { WorkshopOperationError } from '@/lib/services/workshop-data';

const FEEDBACK_LINK_TTL_MS = 14 * 24 * 60 * 60 * 1000; // 14 days

function feedbackDigest(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

function toPublicCustomerName(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  const first = parts[0];
  if (!first) return 'Verified Customer';
  if (parts.length === 1) return first;
  const last = parts[parts.length - 1] || '';
  return `${first} ${last.charAt(0).toUpperCase()}.`;
}

export function mapFeedbackDto(
  doc: ICustomerFeedback & { _id: mongoose.Types.ObjectId },
): CustomerFeedbackDto {
  return {
    id: doc._id.toString(),
    jobCardId: doc.jobCardId.toString(),
    jobCardNumber: doc.jobCardNumber,
    invoiceId: doc.invoiceId ? doc.invoiceId.toString() : undefined,
    invoiceNumber: doc.invoiceNumber || undefined,
    customerId: doc.customerId ? doc.customerId.toString() : undefined,
    customerName: doc.customerName,
    customerPhone: doc.customerPhone,
    registrationNumber: doc.registrationNumber || '',
    carModel: doc.carModel || '',
    overallRating: doc.overallRating,
    serviceQualityRating: doc.serviceQualityRating,
    staffBehaviourRating: doc.staffBehaviourRating,
    pricingRating: doc.pricingRating,
    deliveryRating: doc.deliveryRating,
    comment: doc.comment || '',
    language: doc.language === 'hi' ? 'hi' : 'en',
    publicConsent: Boolean(doc.publicConsent),
    adminApprovedForPublic: Boolean(doc.adminApprovedForPublic),
    approvedAt: doc.approvedAt ? doc.approvedAt.toISOString() : undefined,
    isLowRatingAlert: Boolean(doc.isLowRatingAlert),
    resolutionStatus: doc.resolutionStatus || 'none',
    resolutionNotes: doc.resolutionNotes || '',
    resolvedByName: doc.resolvedByName || undefined,
    resolvedAt: doc.resolvedAt ? doc.resolvedAt.toISOString() : undefined,
    submittedAt: (doc.submittedAt || doc.createdAt || new Date()).toISOString(),
  };
}

export async function createFeedbackLinkForJobCard(
  jobCardIdOrNumber: string,
  actor: SessionPayload,
) {
  if ((await requireStorageMode()) !== 'mongodb') {
    throw new WorkshopOperationError(503, 'MONGODB_REQUIRED', 'Feedback links require MongoDB');
  }
  await connectToDatabase();

  const cleanRef = jobCardIdOrNumber.trim();
  if (!cleanRef) {
    throw new WorkshopOperationError(400, 'INVALID_ID', 'Job card ID or number is required');
  }

  const card = mongoose.isObjectIdOrHexString(cleanRef)
    ? await JobCardModel.findById(cleanRef)
    : await JobCardModel.findOne({ jobCardNumber: cleanRef.toUpperCase() });

  if (!card) {
    throw new WorkshopOperationError(404, 'JOB_CARD_NOT_FOUND', 'Job card not found');
  }
  if (card.status !== 'delivered') {
    throw new WorkshopOperationError(
      409,
      'JOB_CARD_NOT_DELIVERED',
      'Feedback links can only be generated after the vehicle is delivered.',
    );
  }

  const existing = await CustomerFeedbackModel.exists({ jobCardId: card._id });
  if (existing) {
    throw new WorkshopOperationError(
      409,
      'FEEDBACK_ALREADY_SUBMITTED',
      'Customer feedback has already been submitted for this job card.',
    );
  }

  const token = crypto.randomBytes(32).toString('base64url');
  const now = new Date();
  const expiresAt = new Date(now.getTime() + FEEDBACK_LINK_TTL_MS);

  card.feedbackTokenDigest = feedbackDigest(token);
  card.feedbackTokenIssuedAt = now;
  card.feedbackTokenExpiresAt = expiresAt;
  await card.save();

  await recordAuditLog({
    actor,
    action: 'FEEDBACK_LINK_GENERATED',
    resourceType: 'job_card',
    resourceId: card._id.toString(),
    summary: `Generated expiring feedback link for delivered job card ${card.jobCardNumber}`,
  });

  return {
    token,
    expiresAt: expiresAt.toISOString(),
    jobCardId: card._id.toString(),
    jobCardNumber: card.jobCardNumber,
    customerName: card.customerName || 'Customer',
    customerPhone: card.customerPhone || '',
    registrationNumber: card.registrationNumber || '',
    carModel: card.carModel || '',
  };
}

export async function readFeedbackLinkAccess(token: string): Promise<FeedbackLinkAccessDto> {
  const cleanToken = token.trim();
  if (!cleanToken || cleanToken.length < 16) {
    throw new WorkshopOperationError(400, 'INVALID_TOKEN', 'Open the complete feedback link sent by the workshop.');
  }
  if ((await requireStorageMode()) !== 'mongodb') {
    throw new WorkshopOperationError(503, 'MONGODB_REQUIRED', 'Feedback requires MongoDB');
  }

  await connectToDatabase();
  const card = await JobCardModel.findOne({
    feedbackTokenDigest: feedbackDigest(cleanToken),
    feedbackTokenExpiresAt: { $gt: new Date() },
  }).lean();

  if (!card) {
    throw new WorkshopOperationError(
      404,
      'FEEDBACK_LINK_INVALID',
      'This feedback link is invalid or has expired.',
    );
  }

  const [existing, settings] = await Promise.all([
    CustomerFeedbackModel.findOne({ jobCardId: card._id }).lean(),
    getBusinessSettings(),
  ]);

  return {
    jobCardNumber: card.jobCardNumber,
    customerName: card.customerName || 'Valued Customer',
    carModel: card.carModel || '',
    registrationNumber: card.registrationNumber || '',
    deliveredAt: card.actualCompletion ? card.actualCompletion.toISOString() : undefined,
    alreadySubmitted: Boolean(existing),
    googleReviewUrl: settings.googleReviewUrl || '',
    existingFeedback: existing
      ? {
          overallRating: existing.overallRating,
          serviceQualityRating: existing.serviceQualityRating,
          staffBehaviourRating: existing.staffBehaviourRating,
          pricingRating: existing.pricingRating,
          deliveryRating: existing.deliveryRating,
          comment: existing.comment || '',
          publicConsent: Boolean(existing.publicConsent),
          submittedAt: (existing.submittedAt || existing.createdAt || new Date()).toISOString(),
        }
      : undefined,
  };
}

export class FeedbackValidationError extends Error {
  fields: Record<string, string>;
  constructor(fields: Record<string, string>, message: string) {
    super(message);
    this.name = 'FeedbackValidationError';
    this.fields = fields;
  }
}

export async function submitCustomerFeedback(input: {
  token: unknown;
  overallRating: unknown;
  serviceQualityRating: unknown;
  staffBehaviourRating: unknown;
  pricingRating: unknown;
  deliveryRating: unknown;
  comment?: unknown;
  publicConsent?: unknown;
  language?: unknown;
}) {
  const lang: ValidationLang = input.language === 'hi' ? 'hi' : 'en';
  const cleanToken = typeof input.token === 'string' ? input.token.trim() : '';
  if (!cleanToken || cleanToken.length < 16) {
    throw new WorkshopOperationError(
      400,
      'INVALID_TOKEN',
      lang === 'hi' ? 'कृपया कार्यशाला द्वारा भेजा गया पूरा फ़ीडबैक लिंक खोलें।' : 'Open the complete feedback link sent by the workshop.',
    );
  }

  const fieldErrors: Record<string, string> = {};
  const overallRes = validateStarRating(input.overallRating, {
    labelEn: 'Overall rating',
    labelHi: 'कुल रेटिंग',
    lang,
  });
  const serviceRes = validateStarRating(input.serviceQualityRating, {
    labelEn: 'Service quality rating',
    labelHi: 'सर्विस गुणवत्ता रेटिंग',
    lang,
  });
  const staffRes = validateStarRating(input.staffBehaviourRating, {
    labelEn: 'Staff behaviour rating',
    labelHi: 'स्टाफ़ व्यवहार रेटिंग',
    lang,
  });
  const pricingRes = validateStarRating(input.pricingRating, {
    labelEn: 'Pricing rating',
    labelHi: 'कीमत और बिलिंग रेटिंग',
    lang,
  });
  const deliveryRes = validateStarRating(input.deliveryRating, {
    labelEn: 'Delivery & timeliness rating',
    labelHi: 'डिलीवरी और समयबद्धता रेटिंग',
    lang,
  });

  collectFieldError(fieldErrors, 'overallRating', overallRes);
  collectFieldError(fieldErrors, 'serviceQualityRating', serviceRes);
  collectFieldError(fieldErrors, 'staffBehaviourRating', staffRes);
  collectFieldError(fieldErrors, 'pricingRating', pricingRes);
  collectFieldError(fieldErrors, 'deliveryRating', deliveryRes);

  let cleanComment = '';
  if (typeof input.comment === 'string' && input.comment.length > 0) {
    if (!input.comment.trim()) {
      fieldErrors.comment =
        lang === 'hi'
          ? 'समीक्षा केवल खाली स्पेस नहीं हो सकती। कृपया अपना अनुभव लिखें या इसे खाली छोड़ें।'
          : 'Written feedback cannot be only spaces. Share your experience or leave it blank.';
    } else {
      const commentRes = validateMeaningfulText(input.comment, {
        labelEn: 'Written feedback',
        labelHi: 'लिखित प्रतिक्रिया',
        minLen: 3,
        maxLen: 1000,
        minLetters: 2,
        required: false,
        lang,
      });
      collectFieldError(fieldErrors, 'comment', commentRes);
      if (commentRes.valid) cleanComment = commentRes.value;
    }
  }

  if (Object.keys(fieldErrors).length > 0) {
    throw new FeedbackValidationError(
      fieldErrors,
      Object.values(fieldErrors)[0] || 'Please check the highlighted rating fields.',
    );
  }

  if ((await requireStorageMode()) !== 'mongodb') {
    throw new WorkshopOperationError(503, 'MONGODB_REQUIRED', 'Feedback requires MongoDB');
  }
  await connectToDatabase();
  const card = await JobCardModel.findOne({
    feedbackTokenDigest: feedbackDigest(cleanToken),
    feedbackTokenExpiresAt: { $gt: new Date() },
  }).lean();

  if (!card) {
    throw new WorkshopOperationError(
      404,
      'FEEDBACK_LINK_INVALID',
      lang === 'hi' ? 'यह फ़ीडबैक लिंक अमान्य है या समाप्त हो चुका है।' : 'This feedback link is invalid or has expired.',
    );
  }

  if (card.status !== 'delivered') {
    throw new WorkshopOperationError(
      409,
      'JOB_CARD_NOT_DELIVERED',
      'Feedback can only be submitted for delivered job cards.',
    );
  }

  const already = await CustomerFeedbackModel.exists({ jobCardId: card._id });
  if (already) {
    throw new WorkshopOperationError(
      409,
      'FEEDBACK_ALREADY_SUBMITTED',
      lang === 'hi'
        ? 'इस जॉब कार्ड के लिए आपका फ़ीडबैक पहले ही प्राप्त हो चुका है।'
        : 'Feedback has already been submitted for this job card.',
    );
  }

  const invoice = card.invoiceId
    ? await InvoiceModel.findById(card.invoiceId).select('_id invoiceNumber').lean()
    : await InvoiceModel.findOne({ jobCardId: card._id }).select('_id invoiceNumber').lean();

  const isLowRating = overallRes.value <= 3;

  let created: ICustomerFeedback & { _id: mongoose.Types.ObjectId };
  try {
    created = (
      await CustomerFeedbackModel.create({
        jobCardId: card._id,
        jobCardNumber: card.jobCardNumber,
        invoiceId: invoice?._id || undefined,
        invoiceNumber: invoice?.invoiceNumber || '',
        customerId: card.customerId || undefined,
        vehicleId: card.vehicleId || undefined,
        customerName: card.customerName || 'Valued Customer',
        customerPhone: card.customerPhone || '',
        registrationNumber: card.registrationNumber || '',
        carModel: card.carModel || '',
        overallRating: overallRes.value,
        serviceQualityRating: serviceRes.value,
        staffBehaviourRating: staffRes.value,
        pricingRating: pricingRes.value,
        deliveryRating: deliveryRes.value,
        comment: cleanComment,
        language: lang,
        publicConsent: input.publicConsent === true,
        adminApprovedForPublic: false,
        isLowRatingAlert: isLowRating,
        resolutionStatus: isLowRating ? 'open' : 'none',
        submittedAt: new Date(),
      })
    ).toObject() as ICustomerFeedback & { _id: mongoose.Types.ObjectId };
  } catch (err: unknown) {
    const mongoErr = err as { code?: number };
    if (mongoErr?.code === 11000) {
      throw new WorkshopOperationError(
        409,
        'FEEDBACK_ALREADY_SUBMITTED',
        lang === 'hi'
          ? 'इस जॉब कार्ड के लिए आपका फ़ीडबैक पहले ही प्राप्त हो चुका है।'
          : 'Feedback has already been submitted for this job card.',
      );
    }
    throw err;
  }

  if (isLowRating) {
    await notifyAdminLowRatingFeedback({
      feedbackId: created._id.toString(),
      jobCardNumber: card.jobCardNumber,
      customerName: created.customerName,
      customerPhone: created.customerPhone,
      overallRating: overallRes.value,
      registrationNumber: created.registrationNumber,
    });
  }

  const settings = await getBusinessSettings();

  return {
    feedback: mapFeedbackDto(created),
    googleReviewUrl: settings.googleReviewUrl || '',
  };
}

export async function listAdminFeedback(params: {
  q?: string;
  rating?: string;
  resolutionStatus?: string;
  testimonialStatus?: string;
  from?: string;
  to?: string;
  page?: number;
  limit?: number;
}) {
  if ((await requireStorageMode()) !== 'mongodb') {
    return {
      items: [] as CustomerFeedbackDto[],
      total: 0,
      page: 1,
      limit: 20,
      hasMore: false,
      summary: {
        totalCount: 0,
        averageOverallRating: 0,
        lowRatingCount: 0,
        openComplaintsCount: 0,
        approvedTestimonialsCount: 0,
      },
    };
  }
  await connectToDatabase();

  const page = Math.max(1, params.page || 1);
  const limit = Math.min(50, Math.max(1, params.limit || 20));
  const filter: Record<string, unknown> = {};

  if (params.q?.trim()) {
    const rx = new RegExp(params.q.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [
      { customerName: rx },
      { customerPhone: rx },
      { jobCardNumber: rx },
      { registrationNumber: rx },
      { comment: rx },
    ];
  }

  if (params.rating === 'low') {
    filter.overallRating = { $lte: 3 };
  } else if (params.rating && ['1', '2', '3', '4', '5'].includes(params.rating)) {
    filter.overallRating = Number(params.rating);
  }

  if (params.resolutionStatus && ['none', 'open', 'in_progress', 'resolved'].includes(params.resolutionStatus)) {
    filter.resolutionStatus = params.resolutionStatus;
  }

  if (params.testimonialStatus === 'approved') {
    filter.publicConsent = true;
    filter.adminApprovedForPublic = true;
  } else if (params.testimonialStatus === 'pending_approval') {
    filter.publicConsent = true;
    filter.adminApprovedForPublic = false;
  } else if (params.testimonialStatus === 'no_consent') {
    filter.publicConsent = false;
  }

  if (params.from || params.to) {
    const range: Record<string, Date> = {};
    if (params.from && /^\d{4}-\d{2}-\d{2}$/.test(params.from)) {
      range.$gte = new Date(`${params.from}T00:00:00.000+05:30`);
    }
    if (params.to && /^\d{4}-\d{2}-\d{2}$/.test(params.to)) {
      range.$lte = new Date(`${params.to}T23:59:59.999+05:30`);
    }
    if (Object.keys(range).length > 0) {
      filter.submittedAt = range;
    }
  }

  const [docs, total, aggStats] = await Promise.all([
    CustomerFeedbackModel.find(filter)
      .sort({ submittedAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    CustomerFeedbackModel.countDocuments(filter),
    CustomerFeedbackModel.aggregate([
      {
        $group: {
          _id: null,
          totalCount: { $sum: 1 },
          avgOverall: { $avg: '$overallRating' },
          lowRatingCount: { $sum: { $cond: [{ $lte: ['$overallRating', 3] }, 1, 0] } },
          openComplaintsCount: {
            $sum: { $cond: [{ $in: ['$resolutionStatus', ['open', 'in_progress']] }, 1, 0] },
          },
          approvedTestimonialsCount: {
            $sum: {
              $cond: [
                { $and: [{ $eq: ['$publicConsent', true] }, { $eq: ['$adminApprovedForPublic', true] }] },
                1,
                0,
              ],
            },
          },
        },
      },
    ]),
  ]);

  const stats = aggStats[0] || {
    totalCount: 0,
    avgOverall: 0,
    lowRatingCount: 0,
    openComplaintsCount: 0,
    approvedTestimonialsCount: 0,
  };

  return {
    items: docs.map((d) => mapFeedbackDto(d as ICustomerFeedback & { _id: mongoose.Types.ObjectId })),
    total,
    page,
    limit,
    hasMore: page * limit < total,
    summary: {
      totalCount: stats.totalCount || 0,
      averageOverallRating: Number((stats.avgOverall || 0).toFixed(2)),
      lowRatingCount: stats.lowRatingCount || 0,
      openComplaintsCount: stats.openComplaintsCount || 0,
      approvedTestimonialsCount: stats.approvedTestimonialsCount || 0,
    },
  };
}

export async function getAdminFeedbackDetail(id: string) {
  if (!mongoose.isObjectIdOrHexString(id)) {
    throw new WorkshopOperationError(400, 'INVALID_ID', 'Invalid feedback ID');
  }
  await connectToDatabase();
  const doc = await CustomerFeedbackModel.findById(id).lean();
  if (!doc) {
    throw new WorkshopOperationError(404, 'NOT_FOUND', 'Feedback record not found');
  }

  const historyFilter: Record<string, unknown> = doc.customerId
    ? { customerId: doc.customerId }
    : doc.customerPhone
      ? { customerPhone: doc.customerPhone }
      : { _id: doc.jobCardId };

  const [jobCards, previousFeedbackDocs] = await Promise.all([
    JobCardModel.find(historyFilter)
      .sort({ createdAt: -1 })
      .limit(10)
      .select('jobCardNumber registrationNumber carModel status createdAt actualCompletion invoiceId')
      .lean(),
    CustomerFeedbackModel.find(
      doc.customerId
        ? { customerId: doc.customerId, _id: { $ne: doc._id } }
        : { customerPhone: doc.customerPhone, _id: { $ne: doc._id } },
    )
      .sort({ submittedAt: -1 })
      .limit(10)
      .lean(),
  ]);

  const invIds = jobCards.map((j) => j.invoiceId).filter(Boolean);
  const invoices = invIds.length
    ? await InvoiceModel.find({ _id: { $in: invIds } })
        .select('_id invoiceNumber totalAmountPaise status')
        .lean()
    : [];
  const invMap = new Map(invoices.map((i) => [i._id.toString(), i]));

  return {
    feedback: mapFeedbackDto(doc as ICustomerFeedback & { _id: mongoose.Types.ObjectId }),
    customerHistory: {
      visits: jobCards.map((j) => {
        const inv = j.invoiceId ? invMap.get(j.invoiceId.toString()) : undefined;
        return {
          jobCardId: j._id.toString(),
          jobCardNumber: j.jobCardNumber,
          registrationNumber: j.registrationNumber || '',
          carModel: j.carModel || '',
          status: j.status,
          createdAt: j.createdAt ? j.createdAt.toISOString() : undefined,
          actualCompletion: j.actualCompletion ? j.actualCompletion.toISOString() : undefined,
          invoiceNumber: inv?.invoiceNumber,
          totalAmountPaise: inv?.totalAmountPaise,
          invoiceStatus: inv?.status,
        };
      }),
      previousFeedback: previousFeedbackDocs.map((p) =>
        mapFeedbackDto(p as ICustomerFeedback & { _id: mongoose.Types.ObjectId }),
      ),
    },
  };
}

export async function updateAdminFeedback(
  id: string,
  action: 'RESOLVE' | 'SET_TESTIMONIAL',
  payload: { resolutionStatus?: unknown; resolutionNotes?: unknown; approved?: unknown },
  actor: SessionPayload,
) {
  if (!mongoose.isObjectIdOrHexString(id)) {
    throw new WorkshopOperationError(400, 'INVALID_ID', 'Invalid feedback ID');
  }
  await connectToDatabase();
  const doc = await CustomerFeedbackModel.findById(id);
  if (!doc) {
    throw new WorkshopOperationError(404, 'NOT_FOUND', 'Feedback record not found');
  }

  if (action === 'RESOLVE') {
    const allowedStatuses: FeedbackResolutionStatus[] = ['none', 'open', 'in_progress', 'resolved'];
    const nextStatus = typeof payload.resolutionStatus === 'string' ? (payload.resolutionStatus as FeedbackResolutionStatus) : doc.resolutionStatus;
    if (!allowedStatuses.includes(nextStatus)) {
      throw new WorkshopOperationError(400, 'INVALID_STATUS', 'Invalid complaint resolution status');
    }

    let cleanNotes = '';
    if (typeof payload.resolutionNotes === 'string' && payload.resolutionNotes.trim()) {
      const notesRes = validateMeaningfulText(payload.resolutionNotes, {
        labelEn: 'Resolution notes',
        minLen: 3,
        maxLen: 1000,
        minLetters: 2,
      });
      if (!notesRes.valid) {
        throw new FeedbackValidationError({ resolutionNotes: notesRes.error || 'Enter valid resolution notes.' }, notesRes.error || 'Enter valid resolution notes.');
      }
      cleanNotes = notesRes.value;
    } else if (nextStatus === 'resolved') {
      throw new FeedbackValidationError(
        { resolutionNotes: 'Resolution notes are required when marking a complaint resolved.' },
        'Resolution notes are required when marking a complaint resolved.',
      );
    }

    doc.resolutionStatus = nextStatus;
    doc.resolutionNotes = cleanNotes;
    if (nextStatus === 'resolved') {
      doc.resolvedBy = new mongoose.Types.ObjectId(actor.userId);
      doc.resolvedByName = actor.fullName;
      doc.resolvedAt = new Date();
    } else {
      doc.resolvedAt = undefined;
    }
    await doc.save();

    await recordAuditLog({
      actor,
      action: 'FEEDBACK_COMPLAINT_UPDATED',
      resourceType: 'customer_feedback',
      resourceId: doc._id.toString(),
      summary: `Updated complaint status on ${doc.jobCardNumber} to ${nextStatus}`,
    });
  } else if (action === 'SET_TESTIMONIAL') {
    if (typeof payload.approved !== 'boolean') {
      throw new WorkshopOperationError(400, 'INVALID_ACTION', 'Specify approved true or false');
    }
    if (payload.approved && !doc.publicConsent) {
      throw new WorkshopOperationError(
        409,
        'CONSENT_REQUIRED',
        'Customer consent is required before publishing a review on the website.',
      );
    }
    doc.adminApprovedForPublic = payload.approved;
    if (payload.approved) {
      doc.approvedBy = new mongoose.Types.ObjectId(actor.userId);
      doc.approvedAt = new Date();
    } else {
      doc.approvedAt = undefined;
    }
    await doc.save();

    await recordAuditLog({
      actor,
      action: payload.approved ? 'FEEDBACK_TESTIMONIAL_APPROVED' : 'FEEDBACK_TESTIMONIAL_UNPUBLISHED',
      resourceType: 'customer_feedback',
      resourceId: doc._id.toString(),
      summary: `${payload.approved ? 'Approved' : 'Unpublished'} public testimonial for ${doc.jobCardNumber}`,
    });
  }

  return mapFeedbackDto(doc.toObject() as ICustomerFeedback & { _id: mongoose.Types.ObjectId });
}

export async function listPublicTestimonials(limit = 6): Promise<PublicTestimonialDto[]> {
  if ((await requireStorageMode()) !== 'mongodb') {
    return [];
  }
  await connectToDatabase();
  const docs = await CustomerFeedbackModel.find({
    publicConsent: true,
    adminApprovedForPublic: true,
  })
    .sort({ submittedAt: -1 })
    .limit(Math.min(12, Math.max(1, limit)))
    .select('customerName carModel overallRating serviceQualityRating comment submittedAt createdAt')
    .lean();

  return docs.map((d) => ({
    id: d._id.toString(),
    customerDisplayName: toPublicCustomerName(d.customerName),
    carModel: d.carModel || 'Car Owner',
    overallRating: d.overallRating,
    serviceQualityRating: d.serviceQualityRating,
    comment: d.comment || '',
    submittedAt: (d.submittedAt || d.createdAt || new Date()).toISOString(),
  }));
}
