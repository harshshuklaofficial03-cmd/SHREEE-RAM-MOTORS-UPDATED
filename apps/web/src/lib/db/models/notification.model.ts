import mongoose, { Schema, type InferSchemaType, type Model } from 'mongoose';

export type NotificationEventType =
  | 'BOOKING_CONFIRMATION'
  | 'PICKUP_UPDATE'
  | 'VEHICLE_RECEIVED'
  | 'REPAIR_APPROVAL'
  | 'VEHICLE_STATUS'
  | 'INVOICE_READY'
  | 'SERVICE_REMINDER'
  | 'LOW_STOCK'
  | 'SUPPLIER_PAYMENT_DUE'
  | 'SALARY_PAYMENT_DUE'
  | 'NEW_BOOKING'
  | 'ESTIMATE_DECISION'
  | 'PENDING_DISCOUNT'
  | 'PURCHASE_RECORDED'
  | 'OVERDUE_PAYMENT'
  | 'DELIVERY_READY'
  | 'LOW_RATING_FEEDBACK';

export type NotificationChannel = 'WHATSAPP' | 'SMS';

export type NotificationStatus =
  | 'QUEUED'
  | 'MANUAL_READY'
  | 'SENT'
  | 'FAILED'
  | 'CONSENT_BLOCKED';

const notificationSchema = new Schema(
  {
    eventType: {
      type: String,
      enum: [
        'BOOKING_CONFIRMATION',
        'PICKUP_UPDATE',
        'VEHICLE_RECEIVED',
        'REPAIR_APPROVAL',
        'VEHICLE_STATUS',
        'INVOICE_READY',
        'SERVICE_REMINDER',
        'LOW_STOCK',
        'SUPPLIER_PAYMENT_DUE',
        'SALARY_PAYMENT_DUE',
        'NEW_BOOKING',
        'ESTIMATE_DECISION',
        'PENDING_DISCOUNT',
        'PURCHASE_RECORDED',
        'OVERDUE_PAYMENT',
        'DELIVERY_READY',
        'LOW_RATING_FEEDBACK',
      ],
      required: true,
      index: true,
    },
    channel: { type: String, enum: ['WHATSAPP', 'SMS'], default: 'WHATSAPP' },
    recipientPhone: { type: String, required: true, trim: true },
    recipientName: { type: String, trim: true, default: '' },
    message: { type: String, required: true },
    manualWhatsAppUrl: { type: String, default: '' },
    trackingUrl: { type: String, default: '' },
    targetHref: { type: String, default: '/dashboard' }, // Clickable notification destination
    referenceCode: { type: String, trim: true, default: '' },
    consentGiven: { type: Boolean, default: true },
    status: {
      type: String,
      enum: ['QUEUED', 'MANUAL_READY', 'SENT', 'FAILED', 'CONSENT_BLOCKED'],
      default: 'QUEUED',
      index: true,
    },
    attempts: { type: Number, default: 0 },
    maxAttempts: { type: Number, default: 3 },
    lastError: { type: String, default: '' },
    providerResponse: { type: String, default: '' },
    readByRoles: { type: [String], default: [] }, // e.g. ['OWNER', 'SUPERVISOR']
    audienceRoles: { type: [String], default: ['OWNER', 'SUPERVISOR'] },
    category: { type: String, enum: ['STAFF_ALERT', 'CUSTOMER_OUTBOX'], default: 'CUSTOMER_OUTBOX' },
    dedupeKey: { type: String, trim: true },
    createdByUserId: { type: String, default: 'system' },
  },
  { timestamps: true },
);

notificationSchema.index({ createdAt: -1 });
notificationSchema.index(
  { dedupeKey: 1 },
  { unique: true, partialFilterExpression: { dedupeKey: { $type: 'string' } } },
);

export type NotificationDocument = InferSchemaType<typeof notificationSchema> & {
  _id: mongoose.Types.ObjectId;
};

export const NotificationModel: Model<NotificationDocument> =
  mongoose.models.Notification ||
  mongoose.model<NotificationDocument>('Notification', notificationSchema);
