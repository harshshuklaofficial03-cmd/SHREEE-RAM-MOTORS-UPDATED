'use client';

import { ArrivalFields } from '@/components/arrival-fields';

import * as React from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Calendar, CheckCircle2, Clock, Search, ArrowRight, AlertCircle, MessageCircle } from 'lucide-react';
import { TIME_SLOTS } from '@srm/config';
import { getWhatsAppEnquiryUrl, WORKSHOP_CONFIG } from '@/lib/config';
import { WORKSHOP_SERVICE_CATALOG } from '@/lib/i18n/public-translations';
import { useLanguage } from '@/components/public/language-context';
import {
  collectFieldError,
  focusFirstInvalidElement,
  getTodayIstDate,
  validateBookingDate,
  validateIndianMobile,
  validateMeaningfulName,
  validateMeaningfulText,
  validateOptionalNotes,
  validateVehicleRegistration,
} from '@/lib/validation';
import { Button } from '@/components/ui/button';
import { Input, Textarea, Select, Label } from '@/components/ui/input';

interface BookingReceipt {
  bookingCode: string;
  customerName: string;
  customerPhone: string;
  registrationNumber: string;
  carModel: string;
  serviceCategory: string;
  preferredDate: string;
  preferredTimeSlot: string;
}

export function BookClient() {
  return (
    <React.Suspense
      fallback={
        <div className="min-h-[60vh] p-12 text-center text-xs text-[#64748B] flex items-center justify-center">
          Loading booking form...
        </div>
      }
    >
      <BookServiceContent />
    </React.Suspense>
  );
}

function BookServiceContent() {
  const searchParams = useSearchParams();
  const preselectedServiceId = searchParams.get('service');
  const { lang, copy } = useLanguage();

  const preselectedService = WORKSHOP_SERVICE_CATALOG.find(
    (s) => s.id === preselectedServiceId,
  );
  const initialServiceValue =
    preselectedService?.en.name ?? WORKSHOP_SERVICE_CATALOG[0]!.en.name;

  const [formData, setFormData] = React.useState({
    customerName: '',
    customerPhone: '',
    registrationNumber: '',
    carModel: '',
    fuelType: 'PETROL',
    serviceCategory: initialServiceValue,
    preferredDate: '',
    preferredTimeSlot: (TIME_SLOTS[0] as string) || '10:00 - 11:00',
    arrivalMode: 'SELF_DROP_OFF',
    pickupAddress: '',
    notes: '',
  });

  const [errors, setErrors] = React.useState<Record<string, string>>({});
  const [submitError, setSubmitError] = React.useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [confirmedBooking, setConfirmedBooking] = React.useState<BookingReceipt | null>(null);
  const submitLockRef = React.useRef(false);

  const nameRef = React.useRef<HTMLInputElement>(null);
  const phoneRef = React.useRef<HTMLInputElement>(null);
  const regRef = React.useRef<HTMLInputElement>(null);
  const modelRef = React.useRef<HTMLInputElement>(null);
  const dateRef = React.useRef<HTMLInputElement>(null);

  const minDate = React.useMemo(() => getTodayIstDate(), []);

  const quickDates = React.useMemo(() => {
    const mk = (offset: number, en: string, hi: string) => {
      const d = new Date(`${minDate}T12:00:00+05:30`);
      d.setUTCDate(d.getUTCDate() + offset);
      return {
        iso: d.toISOString().slice(0, 10),
        label: lang === 'hi' ? hi : en,
        isFriday: d.getUTCDay() === 5,
      };
    };
    return [mk(0, 'Today', 'आज'), mk(1, 'Tomorrow', 'कल'), mk(2, 'Day After', 'परसों')];
  }, [lang, minDate]);

  const isFridaySelected = React.useMemo(() => {
    if (!formData.preferredDate) return false;
    const d = new Date(`${formData.preferredDate}T12:00:00+05:30`);
    return d.getUTCDay() === 5;
  }, [formData.preferredDate]);

  const validateSingleField = (field: keyof typeof formData, value: string): string | undefined => {
    switch (field) {
      case 'customerName':
        return validateMeaningfulName(value, { labelEn: 'Full name', labelHi: 'पूरा नाम', lang }).error;
      case 'customerPhone':
        return validateIndianMobile(value, { required: true, lang }).error;
      case 'registrationNumber':
        return validateVehicleRegistration(value, { required: true, lang }).error;
      case 'carModel':
        return validateMeaningfulText(value, {
          labelEn: 'Car brand & model',
          labelHi: 'गाड़ी का नाम व मॉडल',
          minLen: 2,
          maxLen: 80,
          minLetters: 1,
          lang,
        }).error;
      case 'preferredDate':
        return validateBookingDate(value, { allowPast: false, rejectFriday: true, lang }).error;
      case 'pickupAddress':
        return formData.arrivalMode === 'HOME_PICKUP'
          ? validateMeaningfulText(value, {
              labelEn: 'Pickup address',
              labelHi: 'पिकअप पता',
              minLen: 5,
              maxLen: 500,
              minLetters: 2,
              lang,
            }).error
          : undefined;
      case 'notes':
        return validateOptionalNotes(value, { labelEn: 'Notes', labelHi: 'विवरण', maxLen: 500, lang }).error;
      default:
        return undefined;
    }
  };

  const handleFieldBlur = (field: keyof typeof formData) => {
    const val = formData[field];
    if (!val && field !== 'pickupAddress') return;
    const err = validateSingleField(field, val);
    setErrors((prev) => ({ ...prev, [field]: err || '' }));
  };

  const validateForm = (): boolean => {
    const newErrors: Record<string, string> = {};
    collectFieldError(
      newErrors,
      'customerName',
      validateMeaningfulName(formData.customerName, { labelEn: 'Full name', labelHi: 'पूरा नाम', lang }),
    );
    collectFieldError(
      newErrors,
      'customerPhone',
      validateIndianMobile(formData.customerPhone, { required: true, lang }),
    );
    collectFieldError(
      newErrors,
      'registrationNumber',
      validateVehicleRegistration(formData.registrationNumber, { required: true, lang }),
    );
    collectFieldError(
      newErrors,
      'carModel',
      validateMeaningfulText(formData.carModel, {
        labelEn: 'Car brand & model',
        labelHi: 'गाड़ी का नाम व मॉडल',
        minLen: 2,
        maxLen: 80,
        minLetters: 1,
        lang,
      }),
    );
    collectFieldError(
      newErrors,
      'preferredDate',
      validateBookingDate(formData.preferredDate, { allowPast: false, rejectFriday: true, lang }),
    );
    if (formData.arrivalMode === 'HOME_PICKUP') {
      collectFieldError(
        newErrors,
        'pickupAddress',
        validateMeaningfulText(formData.pickupAddress, {
          labelEn: 'Pickup address',
          labelHi: 'पिकअप पता',
          minLen: 5,
          maxLen: 500,
          minLetters: 2,
          lang,
        }),
      );
    }
    collectFieldError(
      newErrors,
      'notes',
      validateOptionalNotes(formData.notes, { labelEn: 'Notes', labelHi: 'विवरण', maxLen: 500, lang }),
    );

    setErrors(newErrors);
    focusFirstInvalidElement(newErrors, {
      customerName: nameRef,
      customerPhone: phoneRef,
      registrationNumber: regRef,
      carModel: modelRef,
      preferredDate: dateRef,
      pickupAddress: 'pickup-address',
      notes: 'notes',
    });

    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitLockRef.current || isSubmitting) return;

    setSubmitError(null);
    if (!validateForm()) return;

    submitLockRef.current = true;
    setIsSubmitting(true);

    const clean10 = formData.customerPhone.replace(/\D/g, '').slice(-10);

    try {
      const res = await fetch('/api/bookings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal:
          typeof AbortSignal !== 'undefined' && 'timeout' in AbortSignal
            ? AbortSignal.timeout(12000)
            : undefined,
        body: JSON.stringify({
          customerName: formData.customerName.trim(),
          customerPhone: clean10,
          registrationNumber: formData.registrationNumber.toUpperCase().trim(),
          carModel: formData.carModel.trim(),
          fuelType: formData.fuelType,
          serviceCategory: formData.serviceCategory,
          preferredDate: formData.preferredDate,
          preferredTimeSlot: formData.preferredTimeSlot,
          arrivalMode: formData.arrivalMode,
          pickupAddress: formData.pickupAddress.trim(),
          notes: formData.notes.trim() || undefined,
        }),
      });

      const json = await res.json();
      if (!res.ok || !json.success || !json.data?.bookingCode) {
        if (json?.error?.fields && typeof json.error.fields === 'object') {
          setErrors(json.error.fields);
        }
        setSubmitError(json?.error?.message || copy.booking.errServerFallback);
        setIsSubmitting(false);
        submitLockRef.current = false;
        return;
      }

      const receipt: BookingReceipt = {
        bookingCode: json.data.bookingCode,
        customerName: formData.customerName.trim(),
        customerPhone: `+91 ${clean10}`,
        registrationNumber: formData.registrationNumber.toUpperCase().trim(),
        carModel: `${formData.carModel.trim()} (${formData.fuelType})`,
        serviceCategory: formData.serviceCategory,
        preferredDate: formData.preferredDate,
        preferredTimeSlot: formData.preferredTimeSlot,
      };

      // Cache customer's own just-submitted booking reference locally for instant lookup convenience on their device
      try {
        const stored = sessionStorage.getItem('srm_recent_customer_booking');
        const list = stored ? JSON.parse(stored) : [];
        sessionStorage.setItem(
          'srm_recent_customer_booking',
          JSON.stringify([{ ...receipt, last4: clean10.slice(-4) }, ...list.slice(0, 4)]),
        );
      } catch {
        // ignore storage restrictions
      }

      setConfirmedBooking(receipt);
    } catch {
      // Never display a fake confirmation when backend call fails
      setSubmitError(copy.booking.errServerFallback);
    } finally {
      setIsSubmitting(false);
      submitLockRef.current = false;
    }
  };

  const whatsappUrl = getWhatsAppEnquiryUrl(lang);
  const selectedCatalogItem = WORKSHOP_SERVICE_CATALOG.find(
    (s) => s.en.name === formData.serviceCategory,
  );

  return (
    <div className="flex flex-col bilingual-copy">
      {/* Compact Header */}
      <section className="bg-[#10243A] text-white border-b border-[#1E3A5F] py-6 sm:py-9">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-1.5">
          <p className="text-[11px] font-bold uppercase tracking-widest text-[#FB923C]">
            {copy.booking.eyebrow}
          </p>
          <h1 className="font-heading text-2xl sm:text-4xl font-extrabold text-white">
            {copy.booking.title}
          </h1>
          <p className="text-xs sm:text-sm text-[#CBD5E1] max-w-2xl">{copy.booking.subtitle}</p>
        </div>
      </section>

      {/* Main Content */}
      <section className="py-6 sm:py-9 bg-[#F5F6F8]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          {confirmedBooking ? (
            <div
              role="status"
              aria-live="polite"
              className="max-w-2xl mx-auto rounded-lg border border-[#E2E8F0] bg-white p-6 sm:p-8 space-y-6 animate-fade-in"
            >
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-md bg-emerald-50 border border-emerald-200 text-[#15803D] flex items-center justify-center shrink-0">
                  <CheckCircle2 className="w-5 h-5" aria-hidden="true" />
                </div>
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-[#15803D]">
                    {copy.booking.successEyebrow}
                  </p>
                  <h2 className="font-heading text-2xl font-extrabold text-[#10243A] mt-0.5">
                    {copy.booking.successTitle}{' '}
                    <span className="font-mono text-[#EA580C]">
                      {confirmedBooking.bookingCode}
                    </span>
                  </h2>
                  <p className="text-xs text-[#64748B] mt-1">{copy.booking.successDesc}</p>
                </div>
              </div>

              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-4 rounded-md bg-[#F5F6F8] border border-[#E2E8F0] text-xs">
                <div>
                  <dt className="text-[#64748B]">{copy.booking.regLabel.replace(' *', '')}</dt>
                  <dd className="font-bold text-[#10243A] mt-0.5 font-mono">
                    {confirmedBooking.registrationNumber}
                  </dd>
                  <dd className="text-[#64748B]">{confirmedBooking.carModel}</dd>
                </div>
                <div>
                  <dt className="text-[#64748B]">{copy.booking.nameLabel.replace(' *', '')}</dt>
                  <dd className="font-bold text-[#10243A] mt-0.5">
                    {confirmedBooking.customerName}
                  </dd>
                  <dd className="text-[#64748B] font-mono">{confirmedBooking.customerPhone}</dd>
                </div>
                <div>
                  <dt className="text-[#64748B]">
                    {copy.booking.serviceLabel.replace(' *', '')}
                  </dt>
                  <dd className="font-semibold text-[#1F2937] mt-0.5">
                    {selectedCatalogItem ? selectedCatalogItem[lang].name : confirmedBooking.serviceCategory}
                  </dd>
                </div>
                <div>
                  <dt className="text-[#64748B]">{copy.booking.dateLabel.replace(' *', '')}</dt>
                  <dd className="font-semibold text-[#1F2937] mt-0.5">
                    {confirmedBooking.preferredDate} · {confirmedBooking.preferredTimeSlot}
                  </dd>
                </div>
                <div>
                  <dt className="text-[#64748B]">{lang === 'hi' ? 'गाड़ी पहुँचाने का तरीका' : 'Vehicle arrival'}</dt>
                  <dd>{formData.arrivalMode === 'HOME_PICKUP'
                    ? (lang === 'hi' ? 'घर से पिकअप' : 'Home pickup') : (lang === 'hi' ? 'खुद वर्कशॉप लाएँ' : 'Self drop-off')}</dd>
                  {formData.arrivalMode === 'HOME_PICKUP' && <dd>{formData.pickupAddress}</dd>}
                </div>
              </dl>

              <div className="flex flex-wrap gap-3 pt-2">
                <Button
                  href={`/track?code=${encodeURIComponent(confirmedBooking.bookingCode)}`}
                  variant="accent"
                  size="md"
                  className="min-h-[46px]"
                >
                  <Search className="w-4 h-4" aria-hidden="true" />
                  {copy.booking.successTrackBtn}
                </Button>
                <Button
                  variant="outline"
                  size="md"
                  className="min-h-[46px]"
                  onClick={() => {
                    setConfirmedBooking(null);
                    setFormData({
                      customerName: '',
                      customerPhone: '',
                      registrationNumber: '',
                      carModel: '',
                      fuelType: 'PETROL',
                      serviceCategory: WORKSHOP_SERVICE_CATALOG[0]!.en.name,
                      preferredDate: '',
                      preferredTimeSlot: (TIME_SLOTS[0] as string) || '10:00 - 11:00',
                      arrivalMode: 'SELF_DROP_OFF',
                      pickupAddress: '',
                      notes: '',
                    });
                  }}
                >
                  {copy.booking.successNewBtn}
                </Button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              <div className="lg:col-span-8">
                <form
                  onSubmit={handleSubmit}
                  noValidate
                  className="rounded-lg border border-[#E2E8F0] bg-white p-4 sm:p-7 space-y-5"
                >
                  {/* 1. Owner Details */}
                  <fieldset className="space-y-4">
                    <legend className="text-xs font-bold uppercase tracking-wider text-[#EA580C]">
                      {copy.booking.secOwner}
                    </legend>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <Label htmlFor="cust-name">{copy.booking.nameLabel}</Label>
                        <Input
                          ref={nameRef}
                          id="cust-name"
                          name="customerName"
                          autoComplete="name"
                          enterKeyHint="next"
                          required
                          placeholder={copy.booking.namePlaceholder}
                          value={formData.customerName}
                          onBlur={() => handleFieldBlur('customerName')}
                          onChange={(e) => {
                            setFormData({ ...formData, customerName: e.target.value });
                            if (errors.customerName) setErrors({ ...errors, customerName: '' });
                          }}
                          error={errors.customerName}
                          className="min-h-[48px]"
                        />
                      </div>
                      <div>
                        <Label htmlFor="cust-phone">{copy.booking.phoneLabel}</Label>
                        <Input
                          ref={phoneRef}
                          id="cust-phone"
                          name="customerPhone"
                          type="tel"
                          inputMode="tel"
                          autoComplete="tel"
                          enterKeyHint="next"
                          required
                          placeholder={copy.booking.phonePlaceholder}
                          value={formData.customerPhone}
                          onBlur={() => handleFieldBlur('customerPhone')}
                          onChange={(e) => {
                            setFormData({ ...formData, customerPhone: e.target.value });
                            if (errors.customerPhone) setErrors({ ...errors, customerPhone: '' });
                          }}
                          error={errors.customerPhone}
                          className="min-h-[48px]"
                        />
                      </div>
                    </div>
                  </fieldset>

                  {/* 2. Vehicle Info */}
                  <fieldset className="space-y-3.5 pt-4 border-t border-[#E2E8F0]">
                    <legend className="text-xs font-bold uppercase tracking-wider text-[#EA580C]">
                      {copy.booking.secVehicle}
                    </legend>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <Label htmlFor="reg-no">{copy.booking.regLabel}</Label>
                        <Input
                          ref={regRef}
                          id="reg-no"
                          name="registrationNumber"
                          autoCapitalize="characters"
                          autoCorrect="off"
                          spellCheck={false}
                          enterKeyHint="next"
                          required
                          placeholder={copy.booking.regPlaceholder}
                          value={formData.registrationNumber}
                          onBlur={() => handleFieldBlur('registrationNumber')}
                          onChange={(e) => {
                            setFormData({
                              ...formData,
                              registrationNumber: e.target.value.toUpperCase(),
                            });
                            if (errors.registrationNumber) {
                              setErrors({ ...errors, registrationNumber: '' });
                            }
                          }}
                          error={errors.registrationNumber}
                          className="min-h-[48px]"
                        />
                      </div>
                      <div>
                        <Label htmlFor="car-model">{copy.booking.modelLabel}</Label>
                        <Input
                          ref={modelRef}
                          id="car-model"
                          name="carModel"
                          enterKeyHint="next"
                          required
                          placeholder={copy.booking.modelPlaceholder}
                          value={formData.carModel}
                          onBlur={() => handleFieldBlur('carModel')}
                          onChange={(e) => {
                            setFormData({ ...formData, carModel: e.target.value });
                            if (errors.carModel) setErrors({ ...errors, carModel: '' });
                          }}
                          error={errors.carModel}
                          className="min-h-[48px]"
                        />
                      </div>
                    </div>

                    <div className="sm:w-1/2 sm:pr-2">
                      <Label htmlFor="fuel-type">{copy.booking.fuelLabel}</Label>
                      <Select
                        id="fuel-type"
                        name="fuelType"
                        value={formData.fuelType}
                        onChange={(e) => setFormData({ ...formData, fuelType: e.target.value })}
                        className="min-h-[48px]"
                      >
                        <option value="PETROL">Petrol</option>
                        <option value="DIESEL">Diesel</option>
                        <option value="CNG">CNG</option>
                        <option value="HYBRID">Hybrid</option>
                        <option value="ELECTRIC">Electric (EV)</option>
                      </Select>
                    </div>
                  </fieldset>

                  {/* 3. Service & Date */}
                  <fieldset className="space-y-3.5 pt-4 border-t border-[#E2E8F0]">
                    <legend className="text-xs font-bold uppercase tracking-wider text-[#EA580C]">
                      {copy.booking.secService}
                    </legend>
                    <div>
                      <Label htmlFor="service-req">{copy.booking.serviceLabel}</Label>
                      <Select
                        id="service-req"
                        name="serviceCategory"
                        value={formData.serviceCategory}
                        onChange={(e) =>
                          setFormData({ ...formData, serviceCategory: e.target.value })
                        }
                        className="min-h-[48px]"
                      >
                        {WORKSHOP_SERVICE_CATALOG.map((srv) => (
                          <option key={srv.id} value={srv.en.name}>
                            {srv[lang].name}
                          </option>
                        ))}
                        <option value="General Inspection & Estimate">
                          {lang === 'hi'
                            ? 'सामान्य जांच व अन्य रिपेयर एस्टीमेट'
                            : 'General Inspection & Other Repair Estimate'}
                        </option>
                      </Select>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <Label htmlFor="pref-date">{copy.booking.dateLabel}</Label>
                        <div className="flex flex-wrap gap-1.5 mb-2">
                          {quickDates.map((q) => {
                            const active = formData.preferredDate === q.iso;
                            return (
                              <button
                                key={q.iso}
                                type="button"
                                onClick={() => {
                                  setFormData({ ...formData, preferredDate: q.iso });
                                  if (errors.preferredDate) {
                                    setErrors({ ...errors, preferredDate: '' });
                                  }
                                }}
                                className={`px-2.5 min-h-[34px] rounded border text-xs font-bold transition-colors cursor-pointer ${
                                  active
                                    ? 'bg-[#10243A] text-white border-[#10243A]'
                                    : 'bg-[#F5F6F8] text-[#1F2937] border-[#CBD5E1] hover:border-[#10243A]'
                                }`}
                              >
                                {q.label}
                                {q.isFriday ? (lang === 'hi' ? ' (शुक्र)' : ' (Fri)') : ''}
                              </button>
                            );
                          })}
                        </div>
                        <Input
                          ref={dateRef}
                          id="pref-date"
                          name="preferredDate"
                          type="date"
                          min={minDate}
                          required
                          value={formData.preferredDate}
                          onBlur={() => handleFieldBlur('preferredDate')}
                          onChange={(e) => {
                            setFormData({ ...formData, preferredDate: e.target.value });
                            if (errors.preferredDate) setErrors({ ...errors, preferredDate: '' });
                          }}
                          error={errors.preferredDate}
                          className="min-h-[48px]"
                        />
                        {isFridaySelected && (
                          <p className="mt-1.5 text-xs text-amber-900 bg-amber-50 border border-amber-200 rounded px-2.5 py-2">
                            {copy.booking.fridayWarning}
                          </p>
                        )}
                      </div>

                      <div>
                        <Label htmlFor="pref-slot">{copy.booking.slotLabel}</Label>
                        <Select
                          id="pref-slot"
                          name="preferredTimeSlot"
                          value={formData.preferredTimeSlot}
                          onChange={(e) =>
                            setFormData({ ...formData, preferredTimeSlot: e.target.value })
                          }
                          className="min-h-[48px]"
                        >
                          {TIME_SLOTS.map((slot) => (
                            <option key={slot} value={slot}>
                              {slot}
                            </option>
                          ))}
                        </Select>
                      </div>
                    </div>

                    <ArrivalFields
                      mode={formData.arrivalMode}
                      address={formData.pickupAddress}
                      hindi={lang === 'hi'}
                      error={errors.pickupAddress}
                      onBlurAddress={() => handleFieldBlur('pickupAddress')}
                      onChange={(arrivalMode, pickupAddress) => {
                        setFormData({ ...formData, arrivalMode, pickupAddress });
                        if (errors.pickupAddress) setErrors({ ...errors, pickupAddress: '' });
                      }}
                    />
                    <div>
                      <Label htmlFor="notes">{copy.booking.notesLabel}</Label>
                      <Textarea
                        id="notes"
                        name="notes"
                        placeholder={copy.booking.notesPlaceholder}
                        rows={2}
                        maxLength={500}
                        value={formData.notes}
                        error={errors.notes}
                        onBlur={() => handleFieldBlur('notes')}
                        onChange={(e) => {
                          setFormData({ ...formData, notes: e.target.value });
                          if (errors.notes) setErrors({ ...errors, notes: '' });
                        }}
                      />
                    </div>
                  </fieldset>

                  {submitError && (
                    <div
                      role="alert"
                      aria-live="assertive"
                      className="flex items-start gap-2.5 p-3.5 rounded-md bg-red-50 border border-red-200 text-red-900 text-xs font-medium"
                    >
                      <AlertCircle className="w-4 h-4 text-red-700 shrink-0 mt-0.5" aria-hidden="true" />
                      <div className="space-y-1">
                        <p>{submitError}</p>
                        <Link href="/contact" className="underline font-bold inline-block">
                          {copy.hero.ctaContact}
                        </Link>
                      </div>
                    </div>
                  )}

                  <div className="pt-2">
                    <Button
                      type="submit"
                      variant="accent"
                      size="lg"
                      isLoading={isSubmitting}
                      disabled={isSubmitting}
                      className="w-full sm:w-auto justify-center min-h-[48px]"
                    >
                      <Calendar className="w-4 h-4" aria-hidden="true" />
                      <span>{copy.booking.submitBtn}</span>
                      <ArrowRight className="w-4 h-4" aria-hidden="true" />
                    </Button>
                  </div>
                </form>
              </div>

              {/* Right Booking Summary & Direct Support */}
              <aside className="lg:col-span-4 space-y-4">
                <div className="rounded-lg border border-[#E2E8F0] bg-white p-5 space-y-4">
                  <h2 className="font-heading text-base font-bold text-[#10243A]">
                    {copy.booking.asideTitle}
                  </h2>
                  <div className="p-3.5 rounded-md bg-[#F5F6F8] border border-[#E2E8F0] space-y-1.5 text-xs">
                    <p className="font-bold text-[#10243A]">
                      {selectedCatalogItem
                        ? selectedCatalogItem[lang].name
                        : formData.serviceCategory}
                    </p>
                    <p className="text-[#475569] leading-relaxed">{copy.booking.asidePriceNote}</p>
                  </div>

                  <ul className="space-y-2 text-xs text-[#475569]">
                    {copy.booking.bullets.map((line) => (
                      <li key={line}>• {line}</li>
                    ))}
                  </ul>

                  {WORKSHOP_CONFIG.hasVerifiedWhatsapp && (
                    <a
                      href={whatsappUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex w-full items-center justify-center gap-2 rounded-md border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-[#15803D] text-xs font-bold px-4 min-h-[44px] transition-colors"
                    >
                      <MessageCircle className="w-4 h-4" aria-hidden="true" />
                      <span>{copy.hero.ctaWhatsapp}</span>
                    </a>
                  )}
                </div>

                <div className="rounded-lg border border-[#E2E8F0] bg-white p-5 space-y-2 text-xs">
                  <div className="flex items-center gap-2 font-bold text-[#10243A]">
                    <Clock className="w-4 h-4 text-[#EA580C]" aria-hidden="true" />
                    <span>{copy.locationSection.hoursLabel}</span>
                  </div>
                  <p className="text-[#475569]">
                    {lang === 'hi'
                      ? WORKSHOP_CONFIG.operatingHours.weekdaysHi
                      : WORKSHOP_CONFIG.operatingHours.weekdays}
                  </p>
                  <p className="text-[#64748B]">
                    {lang === 'hi'
                      ? WORKSHOP_CONFIG.operatingHours.fridayHi
                      : WORKSHOP_CONFIG.operatingHours.friday}
                  </p>
                </div>
              </aside>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
