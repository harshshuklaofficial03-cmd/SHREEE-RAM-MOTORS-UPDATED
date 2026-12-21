import { connectToDatabase } from '@/lib/db/mongodb';
import {
  NotificationModel,
  type NotificationChannel,
  type NotificationEventType,
} from '@/lib/db/models';

export function buildManualWhatsAppUrl(phone: string, message: string): string {
  const digits = phone.replace(/\D/g, '').slice(-10);
  const target = digits.length === 10 ? `91${digits}` : '';
  return `https://wa.me/${target}?text=${encodeURIComponent(message)}`;
}

function getProviderConfig(channel: NotificationChannel) {
  if (channel === 'WHATSAPP') {
    const url = process.env.WHATSAPP_API_URL || '';
    const token = process.env.WHATSAPP_API_TOKEN || '';
    return { configured: Boolean(url && token), url, token };
  }
  const url = process.env.SMS_API_URL || '';
  const token = process.env.SMS_API_TOKEN || '';
  return { configured: Boolean(url && token), url, token };
}

export function formatEventMessage(input: {
  eventType: NotificationEventType;
  recipientName?: string;
  referenceCode?: string;
  trackingUrl?: string;
  customMessage?: string;
}): string {
  if (input.customMessage?.trim()) return input.customMessage.trim();
  const who = input.recipientName ? ` ${input.recipientName}` : '';
  const ref = input.referenceCode ? ` (${input.referenceCode})` : '';
  const link = input.trackingUrl ? ` Track: ${input.trackingUrl}` : '';

  switch (input.eventType) {
    case 'BOOKING_CONFIRMATION':
      return `Hello${who}, Shree Ram Motors has received your service booking${ref}.${link}`;
    case 'PICKUP_UPDATE':
      return `Hello${who}, pickup status updated for your vehicle${ref}.${link}`;
    case 'VEHICLE_RECEIVED':
      return `Hello${who}, your vehicle has arrived at Shree Ram Motors${ref}. Inspection will begin shortly.${link}`;
    case 'REPAIR_APPROVAL':
      return `Hello${who}, your repair estimate${ref} is ready for approval. Work begins only after your confirmation.${link}`;
    case 'VEHICLE_STATUS':
      return `Hello${who}, service progress updated for your vehicle${ref}.${link}`;
    case 'INVOICE_READY':
      return `Hello${who}, your Shree Ram Motors invoice${ref} is ready.${link}`;
    case 'SERVICE_REMINDER':
      return `Hello${who}, reminder: your vehicle${ref} is due for periodic service at Shree Ram Motors. Call/WhatsApp: +91 9452142157 / +91 9838346562.`;
    case 'LOW_STOCK':
      return `Low stock alert${ref}: reorder required in inventory.`;
    case 'SUPPLIER_PAYMENT_DUE':
      return `Supplier payment due${ref}: review purchase ledger.`;
    case 'SALARY_PAYMENT_DUE':
      return `Salary payment due${ref}: review payroll run.`;
  }
}

export async function dispatchNotification(input: {
  eventType: NotificationEventType;
  channel: NotificationChannel;
  recipientPhone: string;
  recipientName?: string;
  referenceCode?: string;
  trackingUrl?: string;
  targetHref?: string;
  customMessage?: string;
  consentGiven?: boolean;
  createdByUserId?: string;
  mockMode?: boolean;
}) {
  await connectToDatabase();
  const message = formatEventMessage(input);
  const manualWhatsAppUrl = buildManualWhatsAppUrl(input.recipientPhone, message);
  const consentGiven = input.consentGiven !== false;

  const doc = await NotificationModel.create({
    eventType: input.eventType,
    channel: input.channel,
    recipientPhone: input.recipientPhone,
    recipientName: input.recipientName || '',
    message,
    manualWhatsAppUrl,
    trackingUrl: input.trackingUrl || '',
    targetHref: input.targetHref || '/dashboard',
    referenceCode: input.referenceCode || '',
    consentGiven,
    status: consentGiven ? 'QUEUED' : 'CONSENT_BLOCKED',
    createdByUserId: input.createdByUserId || 'system',
  });

  if (!consentGiven) {
    doc.lastError = 'Customer consent not given; automated dispatch blocked.';
    await doc.save();
    return doc.toObject();
  }

  // Safe mock test path: never marks DELIVERED without real provider confirmation
  if (input.mockMode) {
    doc.status = 'MANUAL_READY';
    doc.attempts += 1;
    doc.providerResponse = 'MOCK_QUEUED: Manual WhatsApp fallback ready (no paid API called).';
    await doc.save();
    return doc.toObject();
  }

  const provider = getProviderConfig(input.channel);
  if (!provider.configured) {
    doc.status = 'MANUAL_READY';
    doc.providerResponse = `${input.channel} API not configured. Use manual WhatsApp link fallback.`;
    await doc.save();
    return doc.toObject();
  }

  try {
    doc.attempts += 1;
    const res = await fetch(provider.url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${provider.token}`,
      },
      body: JSON.stringify({ to: input.recipientPhone, message }),
    });
    if (!res.ok) {
      doc.status = 'FAILED';
      doc.lastError = `Provider returned HTTP ${res.status}`;
    } else {
      // Mark SENT (not DELIVERED) until a verified webhook confirms delivery
      doc.status = 'SENT';
      doc.providerResponse = `Accepted by provider (HTTP ${res.status}).`;
    }
  } catch (err) {
    doc.status = 'FAILED';
    doc.lastError = err instanceof Error ? err.message : 'Network error';
  }

  await doc.save();
  return doc.toObject();
}

export async function listNotifications(role: string) {
  await connectToDatabase();
  const filter =
    role === 'OWNER'
      ? {}
      : { eventType: { $nin: ['SUPPLIER_PAYMENT_DUE', 'SALARY_PAYMENT_DUE'] as NotificationEventType[] } };
  const items = await NotificationModel.find(filter).sort({ createdAt: -1 }).limit(100).lean();
  const unreadCount = items.filter((i) => !(i.readByRoles || []).includes(role)).length;
  return {
    unreadCount,
    items: items.map((i) => ({
      id: i._id.toString(),
      eventType: i.eventType,
      channel: i.channel,
      recipientPhone: i.recipientPhone,
      recipientName: i.recipientName,
      message: i.message,
      manualWhatsAppUrl: i.manualWhatsAppUrl,
      trackingUrl: i.trackingUrl,
      targetHref: i.targetHref,
      referenceCode: i.referenceCode,
      consentGiven: i.consentGiven,
      status: i.status,
      attempts: i.attempts,
      maxAttempts: i.maxAttempts,
      lastError: i.lastError,
      providerResponse: i.providerResponse,
      isRead: (i.readByRoles || []).includes(role),
      createdAt: (i.createdAt || new Date()).toISOString(),
    })),
  };
}

export async function retryNotification(id: string) {
  await connectToDatabase();
  const doc = await NotificationModel.findById(id);
  if (!doc) return null;
  if (!doc.consentGiven) {
    doc.status = 'CONSENT_BLOCKED';
    doc.lastError = 'Customer consent required before retrying.';
    await doc.save();
    return doc.toObject();
  }
  if (doc.attempts >= doc.maxAttempts) {
    doc.lastError = `Max retry attempts (${doc.maxAttempts}) reached.`;
    await doc.save();
    return doc.toObject();
  }

  const provider = getProviderConfig(doc.channel as NotificationChannel);
  if (!provider.configured) {
    doc.status = 'MANUAL_READY';
    doc.providerResponse = `${doc.channel} API not configured. Use manual WhatsApp fallback.`;
    await doc.save();
    return doc.toObject();
  }

  doc.attempts += 1;
  try {
    const res = await fetch(provider.url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${provider.token}`,
      },
      body: JSON.stringify({ to: doc.recipientPhone, message: doc.message }),
    });
    if (!res.ok) {
      doc.status = 'FAILED';
      doc.lastError = `Provider returned HTTP ${res.status}`;
    } else {
      doc.status = 'SENT';
      doc.lastError = '';
      doc.providerResponse = `Accepted by provider (HTTP ${res.status}).`;
    }
  } catch (err) {
    doc.status = 'FAILED';
    doc.lastError = err instanceof Error ? err.message : 'Network error';
  }
  await doc.save();
  return doc.toObject();
}

export async function markNotificationsRead(role: string, id?: string) {
  await connectToDatabase();
  if (id) {
    await NotificationModel.findByIdAndUpdate(id, { $addToSet: { readByRoles: role } });
  } else {
    await NotificationModel.updateMany({}, { $addToSet: { readByRoles: role } });
  }
}
