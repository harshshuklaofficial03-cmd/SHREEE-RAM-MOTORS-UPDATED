import { connectToDatabase } from '@/lib/db/mongodb';
import {
  BookingModel,
  EstimateModel,
  InventoryItemModel,
  InvoiceModel,
  JobCardModel,
  NotificationModel,
  SupplierPurchaseModel,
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
    case 'NEW_BOOKING':
      return `New customer booking received${ref}.`;
    case 'ESTIMATE_DECISION':
      return `Customer estimate decision recorded${ref}.`;
    case 'PENDING_DISCOUNT':
      return `Manager discount approval pending${ref}.`;
    case 'PURCHASE_RECORDED':
      return `Spare part purchase received into stock${ref}.`;
    case 'OVERDUE_PAYMENT':
      return `Invoice payment overdue${ref}.`;
    case 'DELIVERY_READY':
      return `Vehicle is ready for delivery${ref}.`;
    case 'LOW_RATING_FEEDBACK':
      return `Low customer rating alert${ref}: review and resolve complaint.`;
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

const ADMIN_ONLY_NOTIFICATION_EVENTS: NotificationEventType[] = [
  'PENDING_DISCOUNT',
  'PURCHASE_RECORDED',
  'SUPPLIER_PAYMENT_DUE',
  'SALARY_PAYMENT_DUE',
  'LOW_RATING_FEEDBACK',
];

async function upsertStaffNotification(params: {
  dedupeKey: string;
  eventType: NotificationEventType;
  message: string;
  referenceCode: string;
  targetHref: string;
  audienceRoles: ('OWNER' | 'SUPERVISOR')[];
  recipientName?: string;
  recipientPhone?: string;
}) {
  await NotificationModel.findOneAndUpdate(
    { dedupeKey: params.dedupeKey },
    {
      $setOnInsert: {
        dedupeKey: params.dedupeKey,
        eventType: params.eventType,
        category: 'STAFF_ALERT',
        channel: 'WHATSAPP',
        recipientPhone: params.recipientPhone || 'Workshop Desk',
        recipientName: params.recipientName || '',
        message: params.message,
        targetHref: params.targetHref,
        referenceCode: params.referenceCode,
        audienceRoles: params.audienceRoles,
        consentGiven: true,
        status: 'MANUAL_READY',
        createdByUserId: 'system',
      },
    },
    { upsert: true },
  );
}

export async function notifyAdminLowRatingFeedback(params: {
  feedbackId: string;
  jobCardNumber: string;
  customerName: string;
  customerPhone: string;
  overallRating: number;
  registrationNumber?: string;
}) {
  await connectToDatabase();
  const car = params.registrationNumber ? ` (${params.registrationNumber})` : '';
  await upsertStaffNotification({
    dedupeKey: `LOW-FEEDBACK-${params.feedbackId}`,
    eventType: 'LOW_RATING_FEEDBACK',
    message: `Low rating (${params.overallRating}/5 ★) from ${params.customerName} on ${params.jobCardNumber}${car}. Action required.`,
    referenceCode: params.jobCardNumber,
    targetHref: `/dashboard/feedback?rating=low&feedbackId=${encodeURIComponent(params.feedbackId)}`,
    audienceRoles: ['OWNER'],
    recipientName: params.customerName,
    recipientPhone: params.customerPhone,
  });
}

export async function syncWorkshopNotifications(role: string) {
  await connectToDatabase();
  const now = new Date();
  const twoWeeksAgo = new Date(now.getTime() - 14 * 86400000);
  const todayYmd = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(now);

  const [pendingBookings, decidedEstimates, lowStockItems, readyCards, overdueInvoices, pendingDiscounts, recentPurchases] =
    await Promise.all([
      BookingModel.find({ status: 'pending' }).sort({ createdAt: -1 }).limit(10).lean(),
      EstimateModel.find({ status: { $in: ['approved', 'rejected'] }, decidedAt: { $gte: twoWeeksAgo } })
        .sort({ decidedAt: -1 })
        .limit(10)
        .lean(),
      InventoryItemModel.find({ stockLevel: { $in: ['low_stock', 'out_of_stock'] } }).limit(15).lean(),
      JobCardModel.find({ status: 'completed' }).sort({ updatedAt: -1 }).limit(10).lean(),
      InvoiceModel.find({
        status: { $in: ['issued', 'overdue'] },
        dueDate: { $lt: now },
      })
        .sort({ dueDate: 1 })
        .limit(10)
        .lean(),
      role === 'OWNER'
        ? InvoiceModel.find({ discountApprovalStatus: 'pending' }).sort({ updatedAt: -1 }).limit(10).lean()
        : Promise.resolve([]),
      role === 'OWNER'
        ? SupplierPurchaseModel.find({ receivedAt: { $gte: twoWeeksAgo } }).sort({ receivedAt: -1 }).limit(10).lean()
        : Promise.resolve([]),
    ]);

  const tasks: Promise<unknown>[] = [];

  for (const b of pendingBookings) {
    tasks.push(
      upsertStaffNotification({
        dedupeKey: `BK-${b._id}`,
        eventType: 'NEW_BOOKING',
        message: `New booking ${b.bookingCode} from ${b.customerName} (${b.registrationNumber}) for ${b.preferredDate}.`,
        referenceCode: b.bookingCode,
        targetHref: '/dashboard/bookings',
        audienceRoles: ['OWNER', 'SUPERVISOR'],
        recipientName: b.customerName,
        recipientPhone: b.customerPhone,
      }),
    );
  }

  if (decidedEstimates.length > 0) {
    const jcIds = decidedEstimates.map((e) => e.jobCardId).filter(Boolean);
    const jcs = await JobCardModel.find({ _id: { $in: jcIds } }).select('jobCardNumber registrationNumber').lean();
    const jcMap = new Map(jcs.map((j) => [j._id.toString(), j]));
    for (const est of decidedEstimates) {
      const jc = est.jobCardId ? jcMap.get(est.jobCardId.toString()) : undefined;
      const cardNo = jc?.jobCardNumber || est.estimateNumber.replace(/^EST-/, '');
      tasks.push(
        upsertStaffNotification({
          dedupeKey: `EST-${est._id}-R${est.revision || 1}-${est.status}`,
          eventType: 'ESTIMATE_DECISION',
          message: `Estimate ${est.estimateNumber} (Rev ${est.revision || 1}) was ${est.status.toUpperCase()} for ${cardNo}.`,
          referenceCode: est.estimateNumber,
          targetHref: `/dashboard/job-cards?jobCard=${encodeURIComponent(cardNo)}`,
          audienceRoles: ['OWNER', 'SUPERVISOR'],
        }),
      );
    }
  }

  for (const item of lowStockItems) {
    tasks.push(
      upsertStaffNotification({
        dedupeKey: `STOCK-${item._id}-${item.stockLevel}`,
        eventType: 'LOW_STOCK',
        message: `${item.stockLevel === 'out_of_stock' ? 'Out of stock' : 'Low stock'}: ${item.partNumber} (${item.name}) — ${item.quantityInStock} left.`,
        referenceCode: item.partNumber,
        targetHref: `/dashboard/inventory?barcode=${encodeURIComponent(item.partNumber)}`,
        audienceRoles: ['OWNER', 'SUPERVISOR'],
      }),
    );
  }

  for (const jc of readyCards) {
    tasks.push(
      upsertStaffNotification({
        dedupeKey: `READY-${jc._id}`,
        eventType: 'DELIVERY_READY',
        message: `Vehicle ready for delivery: ${jc.jobCardNumber} (${jc.registrationNumber || jc.carModel || 'Car'}).`,
        referenceCode: jc.jobCardNumber,
        targetHref: `/dashboard/job-cards?jobCard=${encodeURIComponent(jc.jobCardNumber)}`,
        audienceRoles: ['OWNER', 'SUPERVISOR'],
        recipientName: jc.customerName || '',
        recipientPhone: jc.customerPhone || 'Workshop Desk',
      }),
    );
  }

  for (const inv of overdueInvoices) {
    const due = Math.max(0, inv.totalAmountPaise - (inv.paidAmountPaise || 0) - (inv.creditAmountPaise || 0));
    if (due <= 0) continue;
    tasks.push(
      upsertStaffNotification({
        dedupeKey: `DUE-${inv._id}-${todayYmd}`,
        eventType: 'OVERDUE_PAYMENT',
        message: `Overdue payment on ${inv.invoiceNumber} (${inv.customerName || 'Customer'}) — ₹${(due / 100).toFixed(2)} due.`,
        referenceCode: inv.invoiceNumber,
        targetHref: `/dashboard/invoices?invoice=${inv._id}`,
        audienceRoles: ['OWNER', 'SUPERVISOR'],
        recipientName: inv.customerName || '',
        recipientPhone: inv.customerPhone || 'Workshop Desk',
      }),
    );
  }

  for (const inv of pendingDiscounts) {
    tasks.push(
      upsertStaffNotification({
        dedupeKey: `DISC-${inv._id}-${inv.requestedDiscountPaise || 0}`,
        eventType: 'PENDING_DISCOUNT',
        message: `Pending discount approval on ${inv.invoiceNumber}: ₹${((inv.requestedDiscountPaise || 0) / 100).toFixed(2)} requested.`,
        referenceCode: inv.invoiceNumber,
        targetHref: `/dashboard/invoices?invoice=${inv._id}`,
        audienceRoles: ['OWNER'],
      }),
    );
  }

  for (const pur of recentPurchases) {
    tasks.push(
      upsertStaffNotification({
        dedupeKey: `PUR-${pur._id}`,
        eventType: 'PURCHASE_RECORDED',
        message: `Purchase received: ${pur.supplier} · ${pur.invoiceNumber} (₹${(pur.totalPaise / 100).toFixed(2)}).`,
        referenceCode: pur.invoiceNumber,
        targetHref: '/dashboard/inventory/purchases',
        audienceRoles: ['OWNER'],
      }),
    );
  }

  if (tasks.length > 0) {
    await Promise.all(tasks);
  }
}

function notificationRoleFilter(role: string) {
  if (role === 'OWNER') {
    return {
      $or: [{ audienceRoles: { $exists: false } }, { audienceRoles: { $size: 0 } }, { audienceRoles: 'OWNER' }],
    };
  }
  return {
    eventType: { $nin: ADMIN_ONLY_NOTIFICATION_EVENTS },
    $or: [{ audienceRoles: { $exists: false } }, { audienceRoles: { $size: 0 } }, { audienceRoles: 'SUPERVISOR' }],
  };
}

export async function listNotifications(role: string, options?: { summaryOnly?: boolean }) {
  await connectToDatabase();
  await syncWorkshopNotifications(role);

  const filter = notificationRoleFilter(role);
  const limit = options?.summaryOnly ? 15 : 100;
  const items = await NotificationModel.find(filter).sort({ createdAt: -1 }).limit(limit).lean();
  const unreadCount = await NotificationModel.countDocuments({
    ...filter,
    readByRoles: { $ne: role },
  });

  let pendingApprovals: Array<{
    id: string;
    kind: 'DISCOUNT' | 'ESTIMATE';
    title: string;
    subtitle: string;
    amountPaise: number;
    targetHref: string;
    revision?: number;
  }> = [];

  const [pendingEstimates, pendingDiscounts] = await Promise.all([
    EstimateModel.find({ status: 'sent' }).sort({ updatedAt: -1 }).limit(20).lean(),
    role === 'OWNER'
      ? InvoiceModel.find({ discountApprovalStatus: 'pending' }).sort({ updatedAt: -1 }).limit(20).lean()
      : Promise.resolve([]),
  ]);

  for (const inv of pendingDiscounts) {
    pendingApprovals.push({
      id: inv._id.toString(),
      kind: 'DISCOUNT',
      title: `Discount Approval · ${inv.invoiceNumber}`,
      subtitle: `${inv.customerName || 'Customer'} (${inv.registrationNumber || 'Counter'}) · Requested ₹${((inv.requestedDiscountPaise || 0) / 100).toFixed(2)}`,
      amountPaise: inv.requestedDiscountPaise || 0,
      targetHref: `/dashboard/invoices?invoice=${inv._id}`,
    });
  }

  if (pendingEstimates.length > 0) {
    const jcIds = pendingEstimates.map((e) => e.jobCardId).filter(Boolean);
    const jcs = await JobCardModel.find({ _id: { $in: jcIds } })
      .select('jobCardNumber registrationNumber customerName')
      .lean();
    const jcMap = new Map(jcs.map((j) => [j._id.toString(), j]));
    for (const est of pendingEstimates) {
      const jc = est.jobCardId ? jcMap.get(est.jobCardId.toString()) : undefined;
      if (!jc) continue;
      pendingApprovals.push({
        id: jc._id.toString(),
        kind: 'ESTIMATE',
        title: `Estimate Approval · ${est.estimateNumber} (Rev ${est.revision || 1})`,
        subtitle: `${jc.jobCardNumber} · ${jc.customerName || 'Customer'} (${jc.registrationNumber || ''}) · Total ₹${(est.totalAmountPaise / 100).toFixed(2)}`,
        amountPaise: est.totalAmountPaise,
        revision: est.revision || 1,
        targetHref: `/dashboard/job-cards?jobCard=${encodeURIComponent(jc.jobCardNumber)}`,
      });
    }
  }

  return {
    unreadCount,
    pendingApprovalsCount: pendingApprovals.length,
    ...(options?.summaryOnly ? {} : { pendingApprovals }),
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
  const roleFilter = notificationRoleFilter(role);
  if (id) {
    await NotificationModel.findOneAndUpdate({ _id: id, ...roleFilter }, { $addToSet: { readByRoles: role } });
  } else {
    await NotificationModel.updateMany(roleFilter, { $addToSet: { readByRoles: role } });
  }
}
