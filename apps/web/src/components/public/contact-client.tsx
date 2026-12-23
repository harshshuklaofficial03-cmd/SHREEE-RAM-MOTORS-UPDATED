'use client';

import * as React from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { SRM_BRAND } from '@/lib/brand';
import {
  MapPin,
  Clock,
  Mail,
  Navigation,
  CheckCircle2,
  Send,
  Phone,
  MessageCircle,
  ExternalLink,
} from 'lucide-react';
import { getWhatsAppEnquiryUrl, WORKSHOP_CONFIG } from '@/lib/config';
import { useLanguage } from '@/components/public/language-context';
import {
  collectFieldError,
  focusFirstInvalidElement,
  validateIndianMobile,
  validateMeaningfulName,
  validateMeaningfulText,
} from '@/lib/validation';
import { Button } from '@/components/ui/button';
import { Input, Textarea, Label } from '@/components/ui/input';

export function ContactClient() {
  const { lang, copy } = useLanguage();
  const [formData, setFormData] = React.useState({
    name: '',
    phone: '',
    carModel: '',
    message: '',
  });
  const [errors, setErrors] = React.useState<Record<string, string>>({});
  const [submitted, setSubmitted] = React.useState(false);

  const whatsappUrl = getWhatsAppEnquiryUrl(lang);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const nextErrors: Record<string, string> = {};
    collectFieldError(
      nextErrors,
      'name',
      validateMeaningfulName(formData.name, { labelEn: 'Full name', labelHi: 'पूरा नाम', lang }),
    );
    collectFieldError(
      nextErrors,
      'phone',
      validateIndianMobile(formData.phone, { required: true, lang }),
    );
    if (formData.carModel.trim()) {
      collectFieldError(
        nextErrors,
        'carModel',
        validateMeaningfulText(formData.carModel, {
          labelEn: 'Car model',
          labelHi: 'गाड़ी का मॉडल',
          minLen: 2,
          maxLen: 80,
          minLetters: 1,
          lang,
        }),
      );
    }
    collectFieldError(
      nextErrors,
      'message',
      validateMeaningfulText(formData.message, {
        labelEn: 'Enquiry message',
        labelHi: 'संदेश / गाड़ी की समस्या',
        minLen: 5,
        maxLen: 1000,
        minLetters: 2,
        lang,
      }),
    );

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      focusFirstInvalidElement(nextErrors, {
        name: 'contact-name',
        phone: 'contact-phone',
        carModel: 'contact-car',
        message: 'contact-message',
      });
      return;
    }
    setSubmitted(true);
  };

  return (
    <div className="flex flex-col bilingual-copy">
      {/* Compact Header */}
      <section className="bg-[#10243A] text-white border-b border-[#1E3A5F] py-6 sm:py-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-1.5">
          <p className="text-[11px] font-bold uppercase tracking-widest text-[#FB923C]">
            {lang === 'hi' ? 'संपर्क व वर्कशॉप लोकेशन' : 'Workshop Contact & Directions'}
          </p>
          <h1 className="font-heading text-2xl sm:text-4xl font-extrabold text-white max-w-2xl">
            {lang === 'hi' ? 'श्री राम मोटर्स से संपर्क करें' : 'Contact Shree Ram Motors'}
          </h1>
          <p className="text-xs sm:text-sm text-[#CBD5E1] max-w-2xl">
            {lang === 'hi'
              ? 'शांतिपुरम, फाफामऊ, प्रयागराज में रिपेयर एस्टीमेट, सर्विस टाइमिंग या रास्ता जानने के लिए संपर्क करें।'
              : 'Reach our Shantipuram, Prayagraj workshop for repair estimates, diagnostic slots, or directions.'}
          </p>
        </div>
      </section>

      {/* Main Content */}
      <section id="workshop-desk" className="py-7 sm:py-11 bg-[#F5F6F8]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* Left: Verified Address, Timings & Direct Channels */}
          <div className="lg:col-span-5 space-y-4">
            <div className="rounded-lg border border-[#E2E8F0] bg-white divide-y divide-[#E2E8F0]">
              <div className="p-5 flex items-start gap-3">
                <MapPin className="w-4 h-4 text-[#EA580C] shrink-0 mt-0.5" aria-hidden="true" />
                <div className="space-y-1.5 text-xs">
                  <h2 className="font-heading text-sm font-bold text-[#10243A]">
                    {copy.locationSection.addressLabel}
                  </h2>
                  <p className="text-[#475569] leading-relaxed">{WORKSHOP_CONFIG.address}</p>
                  <p className="text-[#64748B]">
                    {lang === 'hi' ? 'प्रमुख स्थान:' : 'Landmark:'}{' '}
                    {WORKSHOP_CONFIG.addressDetails.landmark}
                  </p>
                  <a
                    href={WORKSHOP_CONFIG.geo.mapsDirectionsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-[#EA580C] hover:text-[#C2410C] font-bold pt-1"
                  >
                    <Navigation className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{copy.locationSection.mapsBtn}</span>
                  </a>
                </div>
              </div>

              <div className="p-5 flex items-start gap-3">
                <Clock className="w-4 h-4 text-[#EA580C] shrink-0 mt-0.5" aria-hidden="true" />
                <div className="space-y-1 text-xs">
                  <h2 className="font-heading text-sm font-bold text-[#10243A]">
                    {copy.locationSection.hoursLabel}
                  </h2>
                  <p className="text-[#1F2937] font-semibold">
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
              </div>

              <div className="p-5 flex items-start gap-3">
                <Mail className="w-4 h-4 text-[#EA580C] shrink-0 mt-0.5" aria-hidden="true" />
                <div className="space-y-2 text-xs w-full">
                  <h2 className="font-heading text-sm font-bold text-[#10243A]">
                    {copy.locationSection.contactLabel}
                  </h2>

                  <div className="space-y-2.5">
                    <div className="space-y-1">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
                        {lang === 'hi'
                          ? `मैनेजर (${SRM_BRAND.managerName})`
                          : `Manager (${SRM_BRAND.managerName})`}
                      </p>
                      <a
                        href={`tel:${WORKSHOP_CONFIG.phone.replace(/\s+/g, '')}`}
                        className="inline-flex items-center gap-1.5 font-bold text-[#10243A] hover:text-[#EA580C]"
                      >
                        <Phone className="w-3.5 h-3.5 text-[#EA580C]" aria-hidden="true" />
                        <span>{WORKSHOP_CONFIG.phone}</span>
                      </a>
                    </div>

                    <div className="space-y-1">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
                        {lang === 'hi' ? 'ओनर संपर्क नंबर' : 'Owner Contact Numbers'}
                      </p>
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
                        <a
                          href={SRM_BRAND.primaryTelHref}
                          className="inline-flex items-center gap-1.5 font-bold text-[#10243A] hover:text-[#EA580C]"
                        >
                          <Phone className="w-3.5 h-3.5 text-[#EA580C]" aria-hidden="true" />
                          <span>{SRM_BRAND.primaryPhoneDisplay}</span>
                        </a>
                        <a
                          href={SRM_BRAND.secondaryTelHref}
                          className="inline-flex items-center gap-1.5 font-bold text-[#10243A] hover:text-[#EA580C]"
                        >
                          <Phone className="w-3.5 h-3.5 text-[#EA580C]" aria-hidden="true" />
                          <span>{SRM_BRAND.secondaryPhoneDisplay}</span>
                        </a>
                      </div>
                    </div>
                  </div>

                  {WORKSHOP_CONFIG.hasVerifiedWhatsapp && (
                    <div>
                      <a
                        href={whatsappUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-2 rounded-md border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-[#15803D] font-bold px-3 py-2 transition-colors"
                      >
                        <MessageCircle className="w-4 h-4" aria-hidden="true" />
                        <span>{copy.hero.ctaWhatsapp}</span>
                      </a>
                    </div>
                  )}

                  <p>
                    <a
                      href={`mailto:${WORKSHOP_CONFIG.email}`}
                      className="text-[#10243A] hover:underline font-medium break-all"
                    >
                      {WORKSHOP_CONFIG.email}
                    </a>
                  </p>
                </div>
              </div>
            </div>

            <div className="rounded-lg border border-[#E2E8F0] bg-white overflow-hidden">
              <div className="grid grid-cols-2 gap-1 bg-[#10243A]">
                <div className="relative aspect-[16/10] w-full overflow-hidden">
                  <Image
                    src="/images/workshop/workshop-entrance.webp"
                    data-srm-photo="workshop-entrance"
                    alt={
                      lang === 'hi'
                        ? 'श्री राम मोटर्स मुख्य प्रवेश द्वार'
                        : 'Shree Ram Motors main entrance gate on B.B.S. Engineering College Road'
                    }
                    fill
                    loading="lazy"
                    sizes="(max-width: 1024px) 50vw, 220px"
                    className="object-cover"
                  />
                </div>
                <div className="relative aspect-[16/10] w-full overflow-hidden">
                  <Image
                    src="/images/workshop/customer-lounge-store.webp"
                    data-srm-photo="customer-lounge-store"
                    alt={
                      lang === 'hi'
                        ? 'श्री राम मोटर्स कस्टमर लाउंज व ऑफिस'
                        : 'Shree Ram Motors customer lounge and reception desk'
                    }
                    fill
                    loading="lazy"
                    sizes="(max-width: 1024px) 50vw, 220px"
                    className="object-cover"
                  />
                </div>
              </div>
              <div className="p-4 flex items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-[#10243A]">
                  {lang === 'hi' ? 'प्रवेश द्वार व कस्टमर लाउंज' : 'Workshop Entrance & Customer Lounge'}
                </span>
                <Link href="/gallery" className="font-bold text-[#EA580C] hover:underline shrink-0">
                  {lang === 'hi' ? 'गैलरी देखें' : 'View Gallery'}
                </Link>
              </div>
            </div>

            <div className="rounded-lg border border-[#E2E8F0] bg-white p-5 space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-bold text-[#10243A]">GPS Coordinates</span>
                <span className="font-mono text-[#64748B]">
                  {WORKSHOP_CONFIG.geo.latitude.toFixed(4)},{' '}
                  {WORKSHOP_CONFIG.geo.longitude.toFixed(4)}
                </span>
              </div>
              <a
                href={WORKSHOP_CONFIG.justdialListing.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-[#10243A] hover:text-[#EA580C] font-semibold"
              >
                <span>{copy.reviewsSection.ctaListing}</span>
                <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
              </a>
            </div>
          </div>

          {/* Right: Bilingual Enquiry Form */}
          <div className="lg:col-span-7">
            <div className="rounded-lg border border-[#E2E8F0] bg-white p-6 sm:p-8">
              <div className="border-b border-[#E2E8F0] pb-4 mb-6">
                <h2 className="font-heading text-xl font-bold text-[#10243A]">
                  {lang === 'hi' ? 'सर्विस या खर्च से जुड़ा सवाल पूछें' : 'Send a Service Enquiry'}
                </h2>
                <p className="text-xs text-[#64748B] mt-1">
                  {lang === 'hi'
                    ? 'अपनी गाड़ी का मॉडल और परेशानी लिखें। स्लॉट बुक करने के लिए "सर्विस बुक करें" का उपयोग भी कर सकते हैं।'
                    : 'Share your car model and concern, or book a bay slot directly on our Book a Service page.'}
                </p>
              </div>

              {submitted ? (
                <div
                  role="status"
                  aria-live="polite"
                  className="p-6 rounded-md bg-emerald-50 border border-emerald-200 space-y-3 text-xs"
                >
                  <div className="flex items-center gap-2 text-[#15803D] font-bold text-sm">
                    <CheckCircle2 className="w-5 h-5" aria-hidden="true" />
                    <span>
                      {lang === 'hi' ? 'आपका संदेश तैयार है' : 'Enquiry Details Noted'}
                    </span>
                  </div>
                  <p className="text-emerald-950 leading-relaxed">
                    {lang === 'hi'
                      ? `${formData.name} जी, आपकी पूछताछ (${formData.phone}) के लिए नोट कर ली गई है। तुरंत स्लॉट कन्फर्म करने के लिए ऑनलाइन सर्विस बुकिंग भी कर सकते हैं।`
                      : `Thank you, ${formData.name}. Your enquiry details for ${formData.phone} are ready. For confirmed bay scheduling, submit an appointment via Book a Service.`}
                  </p>
                  <div className="flex flex-wrap gap-2 pt-1">
                    <Button href="/book" variant="accent" size="sm" className="min-h-[42px]">
                      {copy.nav.book}
                    </Button>
                    <a
                      href={`mailto:${WORKSHOP_CONFIG.email}?subject=${encodeURIComponent(
                        `Service Enquiry - ${formData.carModel || 'Car Service'} (${formData.name})`,
                      )}&body=${encodeURIComponent(
                        `Name: ${formData.name}\nPhone: ${formData.phone}\nVehicle: ${formData.carModel}\n\nMessage:\n${formData.message}`,
                      )}`}
                      className="inline-flex items-center justify-center rounded-md border border-emerald-300 bg-white px-3.5 min-h-[42px] text-xs font-bold text-[#10243A] hover:bg-emerald-50"
                    >
                      {lang === 'hi' ? 'ईमेल द्वारा भेजें' : 'Send via Email App'}
                    </a>
                    <Button
                      variant="outline"
                      size="sm"
                      className="min-h-[42px]"
                      onClick={() => {
                        setSubmitted(false);
                        setFormData({ name: '', phone: '', carModel: '', message: '' });
                      }}
                    >
                      {lang === 'hi' ? 'नया संदेश लिखें' : 'Send Another'}
                    </Button>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleSubmit} noValidate className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <Label htmlFor="contact-name">{copy.booking.nameLabel}</Label>
                      <Input
                        id="contact-name"
                        name="name"
                        autoComplete="name"
                        required
                        placeholder={copy.booking.namePlaceholder}
                        value={formData.name}
                        onChange={(e) => {
                          setFormData({ ...formData, name: e.target.value });
                          if (errors.name) setErrors({ ...errors, name: '' });
                        }}
                        error={errors.name}
                        className="min-h-[48px]"
                      />
                    </div>
                    <div>
                      <Label htmlFor="contact-phone">{copy.booking.phoneLabel}</Label>
                      <Input
                        id="contact-phone"
                        name="phone"
                        type="tel"
                        inputMode="tel"
                        autoComplete="tel"
                        required
                        placeholder={copy.booking.phonePlaceholder}
                        value={formData.phone}
                        onChange={(e) => {
                          setFormData({ ...formData, phone: e.target.value });
                          if (errors.phone) setErrors({ ...errors, phone: '' });
                        }}
                        error={errors.phone}
                        className="min-h-[48px]"
                      />
                    </div>
                  </div>

                  <div>
                    <Label htmlFor="contact-car">{copy.booking.modelLabel.replace(' *', '')}</Label>
                    <Input
                      id="contact-car"
                      name="carModel"
                      placeholder={copy.booking.modelPlaceholder}
                      value={formData.carModel}
                      error={errors.carModel}
                      onChange={(e) => {
                        setFormData({ ...formData, carModel: e.target.value });
                        if (errors.carModel) setErrors({ ...errors, carModel: '' });
                      }}
                      className="min-h-[48px]"
                    />
                  </div>

                  <div>
                    <Label htmlFor="contact-message">
                      {lang === 'hi' ? 'संदेश / गाड़ी की समस्या *' : 'Message / Vehicle Concern *'}
                    </Label>
                    <Textarea
                      id="contact-message"
                      name="message"
                      required
                      placeholder={copy.booking.notesPlaceholder}
                      rows={4}
                      value={formData.message}
                      onChange={(e) => {
                        setFormData({ ...formData, message: e.target.value });
                        if (errors.message) setErrors({ ...errors, message: '' });
                      }}
                      error={errors.message}
                    />
                  </div>

                  <div className="pt-2">
                    <Button type="submit" variant="accent" size="md" className="min-h-[46px]">
                      <Send className="w-4 h-4" aria-hidden="true" />
                      <span>{lang === 'hi' ? 'जानकारी भेजें' : 'Submit Enquiry'}</span>
                    </Button>
                  </div>
                </form>
              )}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
