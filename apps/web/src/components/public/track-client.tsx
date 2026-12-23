'use client';

import * as React from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  AlertCircle,
  ArrowRight,
  Check,
  CheckCircle2,
  Lock,
  MessageCircle,
  Phone,
  Search,
  Wrench,
} from 'lucide-react';
import { getWhatsAppEnquiryUrl, WORKSHOP_CONFIG } from '@/lib/config';
import { TRACKING_STAGE_LABELS } from '@/lib/i18n/public-translations';
import { useLanguage } from '@/components/public/language-context';
import { formatPaise } from '@/lib/utils';
import { validateIndianMobile } from '@/lib/validation';
import { Button } from '@/components/ui/button';
import { Input, Label } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';

interface TrackedEstimateLineItem {
  name: string;
  kind: 'part' | 'labor';
  quantityOrHours: string;
  amountPaise: number;
}

interface TrackedServiceResult {
  recordType: 'JOB_CARD' | 'BOOKING';
  referenceCode: string;
  vehicleNumber: string;
  carModel: string;
  status: string;
  stageIndex: number;
  statusEn: string;
  statusHi: string;
  descEn: string;
  descHi: string;
  estimatedCompletion?: string;
  preferredDate?: string;
  preferredTimeSlot?: string;
  serviceCategory?: string;
  bayLabel?: string;
  odometerIn?: number;
  complaintSummary?: string;
  inspectionSummary?: string;
  estimateStatus: 'none' | 'sent' | 'approved' | 'rejected';
  approvalLinkRequired?: boolean;
  serviceHistory?: Array<{
    jobCardNumber: string;
    status: string;
    date: string;
    odometerKm: number | null;
    replacedParts: string[];
    invoiceNumber: string | null;
  }>;
  nextServiceDue?: {
    dueDate: string;
    dueOdometerKm: number | null;
  } | null;
  estimateSummary?: {
    discountPaise?: number;
    partsTotalPaise: number;
    laborTotalPaise: number;
    gstRatePercent: number;
    gstPaise: number;
    grandTotalPaise: number;
    lineItems: TrackedEstimateLineItem[];
  } | null;
}

export function TrackClient() {
  return (
    <React.Suspense
      fallback={
        <div className="min-h-[60vh] p-12 text-center text-xs text-[#64748B] flex items-center justify-center">
          Loading service tracker...
        </div>
      }
    >
      <TrackServiceContent />
    </React.Suspense>
  );
}

function TrackServiceContent() {
  const searchParams = useSearchParams();
  const initialCode = searchParams.get('code') || '';
  const { lang, copy } = useLanguage();

  const [code, setCode] = React.useState(initialCode);
  const [phone, setPhone] = React.useState('');
  const [recentSessionRef, setRecentSessionRef] = React.useState<{
    bookingCode: string;
    last4: string;
  } | null>(null);
  const [loading, setLoading] = React.useState(false);
  const [errorMsg, setErrorMsg] = React.useState('');
  const [fieldErrors, setFieldErrors] = React.useState<{ code?: string; phone?: string }>({});
  const [result, setResult] = React.useState<TrackedServiceResult | null>(null);
  const [decisionBusy, setDecisionBusy] = React.useState(false);

  const codeRef = React.useRef<HTMLInputElement>(null);
  const phoneRef = React.useRef<HTMLInputElement>(null);
  const whatsappUrl = getWhatsAppEnquiryUrl(lang);

  // Check ONLY bookings created by this visitor in their own browser session
  React.useEffect(() => {
    try {
      const raw = sessionStorage.getItem('srm_recent_customer_booking');
      if (raw) {
        const list = JSON.parse(raw) as Array<{ bookingCode?: string; last4?: string }>;
        const match = initialCode
          ? list.find((item) => item.bookingCode === initialCode)
          : list[0];
        if (match?.bookingCode && match?.last4) {
          setRecentSessionRef({ bookingCode: match.bookingCode, last4: match.last4 });
          if (initialCode && !phone) {
            setPhone(match.last4);
          }
        }
      }
    } catch {
      // ignore storage failure
    }
  }, [initialCode, phone]);

  const performLookup = React.useCallback(
    async (lookupCode: string, lookupPhone: string, action?: 'APPROVE_ESTIMATE') => {
      setErrorMsg('');
      const cleanCode = lookupCode.trim();
      const phoneRes = validateIndianMobile(lookupPhone, {
        required: true,
        allowLast4: true,
        lang,
      });
      const nextErrors: { code?: string; phone?: string } = {};
      if (!cleanCode || cleanCode.replace(/[^A-Z0-9]/gi, '').length < 4) {
        nextErrors.code =
          lang === 'hi'
            ? 'कृपया सही बुकिंग कोड, जॉब कार्ड नंबर या गाड़ी का नंबर डालें।'
            : 'Please enter a valid Booking Code, Job Card Number, or Vehicle Number.';
      }
      if (!phoneRes.valid) {
        nextErrors.phone =
          phoneRes.error ||
          (lang === 'hi'
            ? 'सत्यापन के लिए मोबाइल नंबर के आखिरी 4 अंक या पूरा नंबर डालें।'
            : 'Enter your registered 10-digit mobile number or its last 4 digits.');
      }
      setFieldErrors(nextErrors);
      if (nextErrors.code) {
        codeRef.current?.focus();
        return;
      }
      if (nextErrors.phone) {
        phoneRef.current?.focus();
        return;
      }
      const cleanDigits = phoneRes.value;

      if (action) setDecisionBusy(true);
      else setLoading(true);

      try {
        const res = await fetch('/api/track', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            code: lookupCode.trim(),
            phone: cleanDigits,
            action,
          }),
        });
        const json = await res.json();
        if (!res.ok || !json.success) {
          setResult(null);
          setErrorMsg(
            res.status === 404
              ? copy.track.notFoundDesc
              : json.error?.message || copy.track.notFoundDesc,
          );
        } else {
          setResult(json.data);
        }
      } catch {
        setErrorMsg(
          lang === 'hi'
            ? 'नेटवर्क समस्या के कारण स्टेटस लोड नहीं हो सका।'
            : 'Unable to check status due to network error. Please try again.',
        );
      } finally {
        setLoading(false);
        setDecisionBusy(false);
      }
    },
    [lang, copy.track.notFoundDesc],
  );

  // Auto-lookup ONLY when visitor navigated directly from their own session booking confirmation
  React.useEffect(() => {
    if (
      initialCode &&
      recentSessionRef &&
      recentSessionRef.bookingCode === initialCode &&
      recentSessionRef.last4 &&
      !result &&
      !loading
    ) {
      performLookup(initialCode, recentSessionRef.last4);
    }
  }, [initialCode, recentSessionRef, result, loading, performLookup]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await performLookup(code, phone);
  };

  return (
    <div className="flex flex-col bilingual-copy">
      {/* Compact Header */}
      <section className="bg-[#10243A] text-white border-b border-[#1E3A5F] py-6 sm:py-9">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-1.5">
          <p className="text-[11px] font-bold uppercase tracking-widest text-[#FB923C]">
            {copy.track.eyebrow}
          </p>
          <h1 className="font-heading text-2xl sm:text-4xl font-extrabold text-white">
            {copy.track.title}
          </h1>
          <p className="text-xs sm:text-sm text-[#CBD5E1] max-w-2xl">{copy.track.subtitle}</p>
        </div>
      </section>

      {/* Main Content */}
      <section className="py-6 sm:py-9 bg-[#F5F6F8] min-h-[460px]">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
          <search>
            <form
              onSubmit={handleSubmit}
              noValidate
              className="rounded-lg border border-[#E2E8F0] bg-white p-5 sm:p-6 space-y-4"
            >
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-end">
                <div className="sm:col-span-6">
                  <Label htmlFor="track-code">{copy.track.refLabel}</Label>
                  <Input
                    ref={codeRef}
                    id="track-code"
                    name="code"
                    autoCapitalize="characters"
                    autoCorrect="off"
                    spellCheck={false}
                    enterKeyHint="next"
                    placeholder={copy.track.refPlaceholder}
                    value={code}
                    error={fieldErrors.code}
                    onChange={(e) => {
                      setCode(e.target.value.toUpperCase());
                      if (fieldErrors.code) setFieldErrors((prev) => ({ ...prev, code: undefined }));
                    }}
                    className="min-h-[48px]"
                  />
                </div>

                <div className="sm:col-span-3">
                  <Label htmlFor="track-phone">{copy.track.phoneLabel}</Label>
                  <Input
                    ref={phoneRef}
                    id="track-phone"
                    name="phone"
                    type="tel"
                    inputMode="numeric"
                    autoComplete="tel"
                    enterKeyHint="done"
                    placeholder={copy.track.phonePlaceholder}
                    value={phone}
                    error={fieldErrors.phone}
                    onChange={(e) => {
                      setPhone(e.target.value);
                      if (fieldErrors.phone) setFieldErrors((prev) => ({ ...prev, phone: undefined }));
                    }}
                    className="min-h-[48px]"
                  />
                </div>

                <div className="sm:col-span-3">
                  <Button
                    type="submit"
                    variant="accent"
                    size="md"
                    isLoading={loading}
                    className="w-full min-h-[48px] justify-center"
                  >
                    <Search className="w-4 h-4" aria-hidden="true" />
                    <span>{copy.track.submitBtn}</span>
                  </Button>
                </div>
              </div>

              <div className="space-y-1 text-xs text-[#64748B]">
                <p className="flex items-start gap-2">
                  <Lock className="w-3.5 h-3.5 text-[#10243A] shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{copy.track.verifyHint}</span>
                </p>
                <p className="pl-5 text-[#475569]">
                  {lang === 'hi'
                    ? 'बुकिंग कोड याद नहीं? केवल अपनी गाड़ी का नंबर (जैसे UP 70 AB 1234) और मोबाइल के आखिरी 4 अंक डालें।'
                    : 'No Booking Code handy? Just enter your Car Number (e.g. UP 70 AB 1234) with the last 4 mobile digits.'}
                </p>
              </div>

              {recentSessionRef && (
                <div className="flex flex-wrap items-center gap-2 pt-1 text-xs text-[#475569]">
                  <span>
                    {lang === 'hi' ? 'आपकी ताज़ा बुकिंग:' : 'Your recent booking:'}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setCode(recentSessionRef.bookingCode);
                      setPhone(recentSessionRef.last4);
                      performLookup(recentSessionRef.bookingCode, recentSessionRef.last4);
                    }}
                    className="font-mono font-bold px-2.5 py-1 rounded border border-[#CBD5E1] bg-[#F5F6F8] text-[#10243A] hover:border-[#EA580C] cursor-pointer"
                  >
                    {recentSessionRef.bookingCode}
                  </button>
                </div>
              )}
            </form>
          </search>

          {errorMsg && (
            <div
              role="status"
              aria-live="polite"
              className="rounded-lg border border-[#E2E8F0] bg-white p-5 sm:p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4"
            >
              <div className="flex items-start gap-3">
                <AlertCircle className="w-5 h-5 text-[#EA580C] shrink-0 mt-0.5" aria-hidden="true" />
                <div className="text-xs space-y-1">
                  <p className="font-bold text-[#10243A] text-sm">{copy.track.notFoundTitle}</p>
                  <p className="text-[#475569]">{errorMsg}</p>
                </div>
              </div>
              <Button href="/contact" variant="outline" size="sm" className="min-h-[42px] shrink-0">
                {copy.hero.ctaContact}
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </Button>
            </div>
          )}

          {result && (
            <div className="rounded-lg border border-[#E2E8F0] bg-white divide-y divide-[#E2E8F0]">
              {/* Verified Vehicle Status Header */}
              <div className="p-5 sm:p-6 flex flex-wrap items-start justify-between gap-4">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-sm font-bold text-[#10243A]">
                      {result.referenceCode}
                    </span>
                    <Badge
                      variant={
                        result.status === 'READY_FOR_DELIVERY' || result.status === 'COMPLETED'
                          ? 'success'
                          : 'orange'
                      }
                    >
                      {lang === 'hi' ? result.statusHi : result.statusEn}
                    </Badge>
                  </div>
                  <h2 className="font-heading text-xl font-extrabold text-[#10243A]">
                    {result.vehicleNumber} · {result.carModel}
                  </h2>
                  <p className="text-xs sm:text-sm text-[#475569]">
                    {lang === 'hi' ? result.descHi : result.descEn}
                  </p>
                </div>

                <div className="sm:text-right text-xs space-y-1">
                  {result.estimatedCompletion ? (
                    <>
                      <span className="text-[#64748B] block">{copy.track.etaLabel}</span>
                      <span className="font-bold text-[#10243A] block">
                        {result.estimatedCompletion}
                      </span>
                    </>
                  ) : result.preferredDate ? (
                    <>
                      <span className="text-[#64748B] block">{copy.booking.slotLabel}</span>
                      <span className="font-bold text-[#10243A] block">
                        {result.preferredDate} · {result.preferredTimeSlot}
                      </span>
                    </>
                  ) : null}
                  {result.bayLabel && (
                    <span className="text-[#64748B] block">
                      {copy.track.bayLabel}: <strong className="text-[#10243A]">{result.bayLabel}</strong>
                    </span>
                  )}
                  {result.nextServiceDue && (
                    <span className="text-[#64748B] block">
                      Next Service: <strong className="text-[#10243A]">{result.nextServiceDue.dueDate}</strong>
                      {result.nextServiceDue.dueOdometerKm ? ` (${result.nextServiceDue.dueOdometerKm} km)` : ''}
                    </span>
                  )}
                </div>
              </div>

              {/* 6-Stage Progress Timeline */}
              <div className="p-5 sm:p-6 bg-[#F5F6F8]">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#64748B] mb-3.5">
                  {copy.track.stageHeading}
                </p>
                <ol className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
                  {TRACKING_STAGE_LABELS.map((stage, idx) => {
                    const completed = idx < result.stageIndex;
                    const current = idx === result.stageIndex;
                    return (
                      <li
                        key={stage.key}
                        className={`rounded-md border p-3 text-xs ${
                          current
                            ? 'border-[#EA580C] bg-orange-50/70 text-[#10243A]'
                            : completed
                              ? 'border-emerald-200 bg-white text-[#10243A]'
                              : 'border-[#E2E8F0] bg-white text-[#64748B]'
                        }`}
                      >
                        <div className="flex items-center justify-between mb-1">
                          <span className="font-mono text-[10px] font-bold">0{idx + 1}</span>
                          {completed && (
                            <Check className="w-3.5 h-3.5 text-[#15803D]" aria-hidden="true" />
                          )}
                          {current && (
                            <Wrench className="w-3.5 h-3.5 text-[#EA580C]" aria-hidden="true" />
                          )}
                        </div>
                        <span className="font-bold block">
                          {lang === 'hi' ? stage.hi : stage.en}
                        </span>
                      </li>
                    );
                  })}
                </ol>
              </div>

              {/* Intake Notes */}
              {result.recordType === 'JOB_CARD' && (
                <div className="p-5 sm:p-6 grid grid-cols-1 md:grid-cols-3 gap-5 text-xs">
                  {typeof result.odometerIn === 'number' && result.odometerIn > 0 && (
                    <div>
                      <span className="text-[#64748B] font-medium block">
                        {copy.track.odometerLabel}
                      </span>
                      <span className="font-mono font-bold text-sm text-[#10243A] mt-0.5 block">
                        {result.odometerIn.toLocaleString('en-IN')} km
                      </span>
                    </div>
                  )}
                  {result.complaintSummary && (
                    <div>
                      <span className="text-[#64748B] font-medium block">
                        {copy.track.reportedIssue}
                      </span>
                      <p className="text-[#1F2937] mt-0.5 leading-relaxed">
                        {result.complaintSummary}
                      </p>
                    </div>
                  )}
                  {result.inspectionSummary && (
                    <div>
                      <span className="text-[#64748B] font-medium block">
                        {copy.track.inspectionNote}
                      </span>
                      <p className="text-[#1F2937] mt-0.5 leading-relaxed">
                        {result.inspectionSummary}
                      </p>
                    </div>
                  )}
                </div>
              )}

              {/* Estimate Breakdown & Customer Approval (No cost/margin data exposed) */}
              {result.estimateSummary && (
                <div className="p-5 sm:p-6 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <h3 className="font-heading text-sm font-bold text-[#10243A]">
                      {copy.track.estHeading}
                    </h3>
                    {result.estimateStatus === 'approved' && (
                      <Badge variant="success" className="gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{copy.track.estApprovedBadge}</span>
                      </Badge>
                    )}
                    {result.estimateStatus === 'sent' && (
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="warning">{copy.track.estPendingMsg}</Badge>
                        {result.approvalLinkRequired ? <span>{lang === 'hi' ? '??????? ?? ???? ??? ???? ??????' : 'Open the approval link sent by the workshop.'}</span> : <Button
                          size="sm"
                          variant="accent"
                          isLoading={decisionBusy}
                          onClick={() => performLookup(code, phone, 'APPROVE_ESTIMATE')}
                        >
                          {copy.track.estApproveBtn}
                        </Button>}
                      </div>
                    )}
                  </div>

                  <div className="overflow-x-auto border border-[#E2E8F0] rounded-md">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-[#F5F6F8] border-b border-[#E2E8F0] text-[11px] uppercase text-[#64748B]">
                        <tr>
                          <th scope="col" className="px-4 py-2.5 font-semibold">
                            {lang === 'hi' ? 'विवरण' : 'Item'}
                          </th>
                          <th scope="col" className="px-4 py-2.5 font-semibold text-right">
                            {lang === 'hi' ? 'मात्रा / समय' : 'Qty / Hrs'}
                          </th>
                          <th scope="col" className="px-4 py-2.5 font-semibold text-right">
                            {lang === 'hi' ? 'राशि' : 'Amount'}
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E2E8F0]">
                        {result.estimateSummary.lineItems.map((item, idx) => (
                          <tr key={idx}>
                            <td className="px-4 py-2.5 font-medium text-[#1F2937]">{item.name}</td>
                            <td className="px-4 py-2.5 text-right tabular-nums text-[#64748B]">
                              {item.quantityOrHours}
                            </td>
                            <td className="px-4 py-2.5 text-right font-mono font-semibold tabular-nums">
                              {formatPaise(item.amountPaise)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  <div className="sm:ml-auto sm:max-w-xs space-y-1.5 text-xs pt-1">
                    <div className="flex justify-between text-[#64748B]">
                      <span>{copy.track.estPartsTotal}</span>
                      <span className="font-mono tabular-nums">
                        {formatPaise(result.estimateSummary.partsTotalPaise)}
                      </span>
                    </div>
                    <div className="flex justify-between text-[#64748B]">
                      <span>{copy.track.estLaborTotal}</span>
                      <span className="font-mono tabular-nums">
                        {formatPaise(result.estimateSummary.laborTotalPaise)}
                      </span>
                    </div>
                    <div className="flex justify-between text-[#64748B]">
                      <span>
                        {copy.track.estGst} ({result.estimateSummary.gstRatePercent}%)
                      </span>
                      <span className="font-mono tabular-nums">
                        {formatPaise(result.estimateSummary.gstPaise)}
                      </span>
                    </div>
                    {!!result.estimateSummary.discountPaise && <div className="flex justify-between text-[#64748B]">
                      <span>{lang === 'hi' ? '???' : 'Discount'}</span>
                      <span>?{formatPaise(result.estimateSummary.discountPaise)}</span>
                    </div>}
                    <div className="flex justify-between text-sm font-extrabold text-[#10243A] pt-2 border-t border-[#E2E8F0]">
                      <span>{copy.track.estGrandTotal}</span>
                      <span className="font-mono tabular-nums">
                        {formatPaise(result.estimateSummary.grandTotalPaise)}
                      </span>
                    </div>
                  </div>
                </div>
              )}

              {/* Customer Support Footer */}
              <div className="p-5 sm:p-6 bg-[#F5F6F8] flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs">
                <p className="text-[#64748B]">{copy.track.privacyNote}</p>
                <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                  {WORKSHOP_CONFIG.hasVerifiedPhone ? (
                    <a
                      href={`tel:${WORKSHOP_CONFIG.phone.replace(/\s+/g, '')}`}
                      className="inline-flex items-center gap-1.5 rounded-md border border-[#CBD5E1] bg-white px-3.5 min-h-[42px] font-bold text-[#10243A] hover:bg-[#F5F6F8]"
                    >
                      <Phone className="w-3.5 h-3.5 text-[#EA580C]" aria-hidden="true" />
                      <span>{copy.hero.ctaCall}</span>
                    </a>
                  ) : (
                    <Link
                      href="/contact#workshop-desk"
                      className="inline-flex items-center gap-1.5 rounded-md border border-[#CBD5E1] bg-white px-3.5 min-h-[42px] font-bold text-[#10243A] hover:bg-[#F5F6F8]"
                    >
                      <Phone className="w-3.5 h-3.5 text-[#EA580C]" aria-hidden="true" />
                      <span>{copy.hero.ctaContact}</span>
                    </Link>
                  )}

                  {WORKSHOP_CONFIG.hasVerifiedWhatsapp && (
                    <a
                      href={whatsappUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-md border border-emerald-200 bg-emerald-50 px-3.5 min-h-[42px] font-bold text-[#15803D]"
                    >
                      <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{copy.mobileBar.whatsapp}</span>
                    </a>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
