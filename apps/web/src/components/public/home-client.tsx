'use client';

import * as React from 'react';
import Image from 'next/image';
import Link from 'next/link';
import {
  ArrowRight,
  Check,
  ChevronDown,
  Clock,
  ExternalLink,
  MapPin,
  MessageCircle,
  Navigation,
  Phone,
  Search,
} from 'lucide-react';
import { getWhatsAppEnquiryUrl, WORKSHOP_CONFIG } from '@/lib/config';
import { GALLERY_ITEMS, HAS_GENUINE_WORKSHOP_PHOTOS } from '@/lib/gallery-data';
import {
  CUSTOMER_FAQS,
  VERIFIED_BRANDS_LIST,
  WORKSHOP_SERVICE_CATALOG,
} from '@/lib/i18n/public-translations';
import { useLanguage } from '@/components/public/language-context';
import { Button } from '@/components/ui/button';

export function HomeClient() {
  const { lang, copy } = useLanguage();
  const featuredServices = WORKSHOP_SERVICE_CATALOG.slice(0, 6);
  const galleryStrip = GALLERY_ITEMS.slice(0, 3);
  const whatsappUrl = getWhatsAppEnquiryUrl(lang);

  return (
    <div className="flex flex-col bilingual-copy">
      {/* ── 2. PREMIUM AUTOMOTIVE HERO ────────────────────────── */}
      <section className="bg-white border-b border-[#E2E8F0]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10 lg:py-14">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-12 items-center">
            {/* Hero Copy Column */}
            <div className="lg:col-span-6 space-y-4">
              <p className="text-[11px] sm:text-xs font-bold uppercase tracking-widest text-[#EA580C]">
                {copy.hero.eyebrow}
              </p>

              <div className="space-y-1.5">
                <h1 className="font-heading text-2xl sm:text-4xl lg:text-[42px] font-extrabold text-[#10243A] tracking-tight leading-[1.16]">
                  {copy.hero.headline}
                </h1>
                <p
                  lang="hi"
                  className="font-devanagari text-base sm:text-xl font-bold text-[#10243A]/90"
                >
                  {copy.hero.hindiTagline}
                </p>
              </div>

              <p className="text-sm text-[#475569] leading-relaxed max-w-xl">
                {copy.hero.subheadline}
              </p>

              {/* Primary + Secondary CTAs */}
              <div className="flex flex-col xs:flex-row flex-wrap items-stretch xs:items-center gap-2.5 pt-1">
                <Button href="/book" variant="accent" size="lg" className="min-h-[48px] justify-center">
                  {copy.hero.ctaBook}
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </Button>
                <Button href="/track" variant="outline" size="lg" className="min-h-[48px] justify-center">
                  <Search className="w-4 h-4 text-[#10243A]" aria-hidden="true" />
                  {copy.hero.ctaTrack}
                </Button>
              </div>

              {/* Direct Call / WhatsApp / Maps Row */}
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs font-semibold">
                {WORKSHOP_CONFIG.hasVerifiedPhone ? (
                  <a
                    href={`tel:${WORKSHOP_CONFIG.phone.replace(/\s+/g, '')}`}
                    className="inline-flex items-center gap-1.5 text-[#10243A] hover:text-[#EA580C] py-1 transition-colors"
                  >
                    <Phone className="w-4 h-4 text-[#EA580C]" aria-hidden="true" />
                    <span>
                      {copy.hero.ctaCall}: {WORKSHOP_CONFIG.phone}
                    </span>
                  </a>
                ) : (
                  <Link
                    href="/contact#workshop-desk"
                    className="inline-flex items-center gap-1.5 text-[#10243A] hover:text-[#EA580C] py-1 transition-colors"
                  >
                    <Phone className="w-4 h-4 text-[#EA580C]" aria-hidden="true" />
                    <span>{copy.hero.ctaContact}</span>
                  </Link>
                )}

                {WORKSHOP_CONFIG.hasVerifiedWhatsapp && (
                  <a
                    href={whatsappUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-[#15803D] hover:underline py-1"
                  >
                    <MessageCircle className="w-4 h-4" aria-hidden="true" />
                    <span>{copy.hero.ctaWhatsapp}</span>
                  </a>
                )}

                <a
                  href={WORKSHOP_CONFIG.geo.mapsDirectionsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-[#64748B] hover:text-[#10243A] py-1 transition-colors"
                >
                  <Navigation className="w-3.5 h-3.5 text-[#EA580C]" aria-hidden="true" />
                  <span>{copy.hero.ctaMaps}</span>
                </a>
              </div>

              {/* Operational Info Bar */}
              <dl className="grid grid-cols-3 gap-3 pt-4 border-t border-[#E2E8F0] text-[11px] sm:text-xs">
                <div>
                  <dt className="text-[#64748B] font-medium">{copy.hero.specHoursLabel}</dt>
                  <dd className="text-[#1F2937] font-bold mt-0.5">{copy.hero.specHoursVal}</dd>
                </div>
                <div>
                  <dt className="text-[#64748B] font-medium">{copy.hero.specDaysLabel}</dt>
                  <dd className="text-[#1F2937] font-bold mt-0.5">{copy.hero.specDaysVal}</dd>
                </div>
                <div>
                  <dt className="text-[#64748B] font-medium">
                    {lang === 'hi' ? 'शुक्रवार' : 'Friday'}
                  </dt>
                  <dd className="text-[#1F2937] font-semibold mt-0.5">{copy.hero.specFriNote}</dd>
                </div>
              </dl>
            </div>

            {/* Hero Photography Column (LCP Priority — genuine open-bonnet servicing) */}
            <div className="lg:col-span-6">
              <figure className="rounded-lg overflow-hidden border border-[#E2E8F0] bg-[#10243A]">
                <div className="relative aspect-[16/10] w-full">
                  <Image
                    src="https://images.unsplash.com/photo-1625047509168-a7026f36de04?auto=format&fit=crop&w=1200&q=85"
                    alt={copy.hero.heroAlt}
                    fill
                    priority
                    fetchPriority="high"
                    sizes="(max-width: 1024px) 100vw, 50vw"
                    className="object-cover"
                  />
                </div>
                <figcaption className="px-4 py-2 bg-[#10243A] text-[11px] text-[#CBD5E1] flex flex-wrap items-center justify-between gap-2">
                  <span>{copy.hero.heroCaption}</span>
                  <span className="font-semibold text-white">Shantipuram, Prayagraj</span>
                </figcaption>
              </figure>
            </div>
          </div>
        </div>
      </section>

      {/* ── 3. CUSTOMER TRUST & SERVICE BENEFITS (Compact Hairline Band) ── */}
      <section className="py-7 sm:py-10 bg-[#F5F6F8] border-b border-[#E2E8F0]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-4">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-widest text-[#EA580C]">
              {copy.trust.eyebrow}
            </p>
            <h2 className="font-heading text-xl sm:text-2xl font-extrabold text-[#10243A] mt-0.5">
              {copy.trust.heading}
            </h2>
          </div>

          <div className="rounded-lg border border-[#E2E8F0] bg-white grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-[#E2E8F0]">
            {copy.trust.items.map((item) => (
              <div key={item.title} className="p-4 sm:p-5 space-y-1.5">
                <div className="flex items-start gap-2">
                  <Check className="w-4 h-4 text-[#EA580C] shrink-0 mt-0.5" aria-hidden="true" />
                  <h3 className="font-heading text-sm font-bold text-[#10243A] leading-snug">
                    {item.title}
                  </h3>
                </div>
                <p className="text-xs text-[#64748B] leading-relaxed pl-6">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── 4. POPULAR WORKSHOP SERVICES ──────────────────────── */}
      <section className="py-8 sm:py-12 bg-white border-b border-[#E2E8F0]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-12">
            <div className="lg:col-span-4 space-y-3">
              <p className="text-[11px] font-bold uppercase tracking-widest text-[#EA580C]">
                {copy.homeServices.eyebrow}
              </p>
              <h2 className="font-heading text-xl sm:text-3xl font-extrabold text-[#10243A]">
                {copy.homeServices.heading}
              </h2>
              <p className="text-xs sm:text-sm text-[#64748B] leading-relaxed">
                {copy.homeServices.intro}
              </p>
              <div className="pt-1">
                <Button href="/services" variant="outline" size="md" className="min-h-[44px]">
                  {copy.homeServices.viewAll}
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </Button>
              </div>
            </div>

            <div className="lg:col-span-8 rounded-lg border border-[#E2E8F0] bg-[#FFFFFF] divide-y divide-[#E2E8F0]">
              {featuredServices.map((srv) => {
                const loc = srv[lang];
                return (
                  <div
                    key={srv.id}
                    className="p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[#F5F6F8] transition-colors"
                  >
                    <div className="space-y-0.5 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-heading text-sm sm:text-base font-bold text-[#10243A]">
                          {loc.name}
                        </h3>
                        <span className="text-[10px] font-semibold text-[#64748B] bg-[#F5F6F8] border border-[#E2E8F0] px-1.5 py-0.5 rounded">
                          {loc.categoryLabel}
                        </span>
                      </div>
                      <p className="text-xs text-[#64748B] leading-relaxed max-w-xl">
                        {loc.summary}
                      </p>
                    </div>
                    <div className="shrink-0">
                      <Button
                        href={`/book?service=${encodeURIComponent(srv.id)}`}
                        variant="outline"
                        size="sm"
                        className="min-h-[40px] w-full sm:w-auto justify-center text-xs"
                      >
                        {copy.homeServices.estimateAction}
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* ── 5. INTRODUCTION TO SHREE RAM MOTORS ───────────────── */}
      <section className="py-8 sm:py-12 bg-[#F5F6F8] border-b border-[#E2E8F0]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-12 items-center">
          <div className="lg:col-span-5">
            <div className="relative aspect-[16/10] lg:aspect-[4/3] w-full rounded-lg overflow-hidden border border-[#E2E8F0] bg-[#10243A]">
              <Image
                src="https://images.pexels.com/photos/33814734/pexels-photo-33814734.jpeg?auto=compress&cs=tinysrgb&w=900"
                alt={
                  lang === 'hi'
                    ? 'सर्विस बे और लिफ्ट के साथ मल्टी-ब्रांड कार वर्कशॉप का दृश्य'
                    : 'Multi-bay indoor automotive repair workshop with vehicle lifts'
                }
                fill
                loading="lazy"
                sizes="(max-width: 1024px) 100vw, 42vw"
                className="object-cover"
              />
            </div>
          </div>

          <div className="lg:col-span-7 space-y-3">
            <p className="text-[11px] font-bold uppercase tracking-widest text-[#EA580C]">
              {copy.introSection.eyebrow}
            </p>
            <h2 className="font-heading text-xl sm:text-3xl font-extrabold text-[#10243A]">
              {copy.introSection.heading}
            </h2>
            <p className="text-xs sm:text-sm text-[#475569] leading-relaxed">
              {copy.introSection.p1}
            </p>
            <p className="text-xs sm:text-sm text-[#475569] leading-relaxed">
              {copy.introSection.p2}
            </p>
            <div className="pt-1">
              <Link
                href="/about"
                className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-bold text-[#10243A] hover:text-[#EA580C] transition-colors py-1"
              >
                <span>{copy.introSection.linkAbout}</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* ── 6. VEHICLE BRANDS SERVICED (Compact Typographic Strip) */}
      <section className="py-7 sm:py-10 bg-white border-b border-[#E2E8F0]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-3.5">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-widest text-[#EA580C]">
                {copy.brandsSection.eyebrow}
              </p>
              <h2 className="font-heading text-lg sm:text-2xl font-extrabold text-[#10243A] mt-0.5">
                {copy.brandsSection.heading}
              </h2>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {VERIFIED_BRANDS_LIST.map((brand) => (
              <span
                key={brand}
                className="rounded border border-[#E2E8F0] bg-[#F5F6F8] px-3 py-1.5 text-xs sm:text-sm font-bold text-[#10243A]"
              >
                {brand}
              </span>
            ))}
          </div>

          <p className="text-[11px] text-[#64748B] leading-relaxed">{copy.brandsSection.note}</p>
        </div>
      </section>

      {/* ── 7. SIMPLE SERVICE BOOKING PROCESS (Connected Rail) ─── */}
      <section className="py-8 sm:py-12 bg-[#F5F6F8] border-b border-[#E2E8F0]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-5">
          <div className="max-w-2xl">
            <p className="text-[11px] font-bold uppercase tracking-widest text-[#EA580C]">
              {copy.processSection.eyebrow}
            </p>
            <h2 className="font-heading text-xl sm:text-3xl font-extrabold text-[#10243A] mt-0.5">
              {copy.processSection.heading}
            </h2>
          </div>

          <ol className="divide-y md:divide-y-0 md:divide-x divide-[#E2E8F0] grid grid-cols-1 md:grid-cols-4 rounded-lg border border-[#E2E8F0] bg-white">
            {copy.processSection.steps.map((item) => (
              <li key={item.step} className="p-4 sm:p-5 space-y-1.5">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-[11px] font-bold text-[#EA580C] bg-orange-50 border border-orange-200 px-1.5 py-0.5 rounded shrink-0">
                    {item.step}
                  </span>
                  <h3 className="font-heading text-sm font-bold text-[#10243A]">{item.title}</h3>
                </div>
                <p className="text-xs text-[#64748B] leading-relaxed">{item.detail}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* ── 8. WORKSHOP PHOTOGRAPHS (Swipeable on mobile, Grid on desktop) ── */}
      <section className="py-8 sm:py-12 bg-white border-b border-[#E2E8F0]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-widest text-[#EA580C]">
                {copy.galleryStrip.eyebrow}
              </p>
              <h2 className="font-heading text-xl sm:text-2xl font-extrabold text-[#10243A] mt-0.5">
                {copy.galleryStrip.heading}
              </h2>
            </div>
            <Link
              href="/gallery"
              className="text-xs font-bold text-[#10243A] hover:text-[#EA580C] transition-colors"
            >
              {copy.galleryStrip.viewAll} &rarr;
            </Link>
          </div>

          {!HAS_GENUINE_WORKSHOP_PHOTOS && (
            <p className="text-xs text-[#64748B] rounded-md border border-[#E2E8F0] bg-[#F5F6F8] px-3 py-2">
              {copy.galleryStrip.illustrativeBanner}
            </p>
          )}

          <div className="flex overflow-x-auto snap-x snap-mandatory gap-3 pb-2 md:grid md:grid-cols-3 md:gap-4 md:overflow-visible md:pb-0">
            {galleryStrip.map((item) => (
              <Link
                key={item.id}
                href="/gallery"
                className="w-[76vw] sm:w-[46vw] md:w-auto shrink-0 snap-start group rounded-md border border-[#E2E8F0] bg-white overflow-hidden hover:border-[#CBD5E1] transition-colors"
              >
                <div className="relative aspect-[16/10] w-full bg-[#10243A]">
                  <Image
                    src={item.imageUrl}
                    alt={lang === 'hi' ? item.altHi : item.alt}
                    fill
                    loading="lazy"
                    sizes="(max-width: 768px) 76vw, 33vw"
                    className="object-cover"
                  />
                </div>
                <div className="p-3 space-y-0.5">
                  <span className="text-[10px] font-bold text-[#EA580C]">
                    {lang === 'hi' ? item.categoryLabelHi : item.categoryLabel}
                  </span>
                  <h3 className="font-heading text-xs sm:text-sm font-bold text-[#10243A]">
                    {lang === 'hi' ? item.titleHi : item.title}
                  </h3>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* ── 9. VERIFIED LOCAL LISTING ─────────────────────────── */}
      <section className="py-7 sm:py-10 bg-[#F5F6F8] border-b border-[#E2E8F0]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="rounded-lg border border-[#E2E8F0] bg-white p-5 sm:p-7 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="space-y-1.5 max-w-2xl">
              <p className="text-[11px] font-bold uppercase tracking-widest text-[#EA580C]">
                {copy.reviewsSection.eyebrow}
              </p>
              <h2 className="font-heading text-lg sm:text-2xl font-extrabold text-[#10243A]">
                {copy.reviewsSection.heading}
              </h2>
              <p className="text-xs sm:text-sm text-[#64748B] leading-relaxed">
                {copy.reviewsSection.description}
              </p>
              <ul className="pt-1 flex flex-col sm:flex-row gap-2 sm:gap-4 text-xs text-[#1F2937] font-medium">
                <li className="inline-flex items-center gap-1.5">
                  <Check className="w-3.5 h-3.5 text-[#15803D] shrink-0" aria-hidden="true" />
                  <span>{copy.reviewsSection.verifiedPoint1}</span>
                </li>
                <li className="inline-flex items-center gap-1.5">
                  <Check className="w-3.5 h-3.5 text-[#15803D] shrink-0" aria-hidden="true" />
                  <span>{copy.reviewsSection.verifiedPoint2}</span>
                </li>
              </ul>
            </div>
            <div className="shrink-0">
              <a
                href={WORKSHOP_CONFIG.justdialListing.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 rounded-md border border-[#CBD5E1] bg-[#F5F6F8] hover:bg-[#E2E8F0] text-[#10243A] text-xs font-bold px-4 min-h-[44px] w-full sm:w-auto transition-colors"
              >
                <span>{copy.reviewsSection.ctaListing}</span>
                <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* ── 10. CUSTOMER FAQ (Native <details>) ───────────────── */}
      <section className="py-8 sm:py-12 bg-white border-b border-[#E2E8F0]">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 space-y-4">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-widest text-[#EA580C]">
              {copy.faqSection.eyebrow}
            </p>
            <h2 className="font-heading text-xl sm:text-2xl font-extrabold text-[#10243A] mt-0.5">
              {copy.faqSection.heading}
            </h2>
          </div>

          <div className="divide-y divide-[#E2E8F0] border-y border-[#E2E8F0]">
            {CUSTOMER_FAQS.map((faq, idx) => (
              <details key={idx} name="srm-home-faq" className="srm-faq group py-3">
                <summary className="flex items-center justify-between gap-4 cursor-pointer text-xs sm:text-sm font-bold text-[#10243A] py-1">
                  <span>{lang === 'hi' ? faq.qHi : faq.qEn}</span>
                  <ChevronDown
                    className="srm-faq-chevron w-4 h-4 text-[#64748B] shrink-0 transition-transform duration-150"
                    aria-hidden="true"
                  />
                </summary>
                <p className="text-xs sm:text-sm text-[#475569] leading-relaxed pt-2 pr-6">
                  {lang === 'hi' ? faq.aHi : faq.aEn}
                </p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* ── 11. WORKSHOP LOCATION & CONTACT INFORMATION ───────── */}
      <section className="py-8 sm:py-12 bg-[#F5F6F8] border-b border-[#E2E8F0]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="rounded-lg border border-[#E2E8F0] bg-white p-5 sm:p-7 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
            <div className="lg:col-span-8 space-y-3">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-widest text-[#EA580C]">
                  {copy.locationSection.eyebrow}
                </p>
                <h2 className="font-heading text-lg sm:text-2xl font-extrabold text-[#10243A] mt-0.5">
                  {copy.locationSection.heading}
                </h2>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div className="flex items-start gap-2.5">
                  <MapPin className="w-4 h-4 text-[#EA580C] shrink-0 mt-0.5" aria-hidden="true" />
                  <div>
                    <span className="font-bold text-[#10243A] block">
                      {copy.locationSection.addressLabel}
                    </span>
                    <span className="text-[#475569] leading-relaxed block mt-0.5">
                      {WORKSHOP_CONFIG.address}
                    </span>
                  </div>
                </div>

                <div className="flex items-start gap-2.5">
                  <Clock className="w-4 h-4 text-[#EA580C] shrink-0 mt-0.5" aria-hidden="true" />
                  <div>
                    <span className="font-bold text-[#10243A] block">
                      {copy.locationSection.hoursLabel}
                    </span>
                    <span className="text-[#1F2937] font-medium block mt-0.5">
                      {lang === 'hi'
                        ? WORKSHOP_CONFIG.operatingHours.weekdaysHi
                        : WORKSHOP_CONFIG.operatingHours.weekdays}
                    </span>
                    <span className="text-[#64748B] block">
                      {lang === 'hi'
                        ? WORKSHOP_CONFIG.operatingHours.fridayHi
                        : WORKSHOP_CONFIG.operatingHours.friday}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            <div className="lg:col-span-4 flex flex-col gap-2">
              <a
                href={WORKSHOP_CONFIG.geo.mapsDirectionsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 rounded-md bg-[#10243A] hover:bg-[#1E3A5F] text-white text-xs font-bold px-4 min-h-[44px] transition-colors"
              >
                <Navigation className="w-4 h-4 text-[#EA580C]" aria-hidden="true" />
                <span>{copy.locationSection.mapsBtn}</span>
              </a>

              {WORKSHOP_CONFIG.hasVerifiedWhatsapp && (
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-2 rounded-md border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-[#15803D] text-xs font-bold px-4 min-h-[44px] transition-colors"
                >
                  <MessageCircle className="w-4 h-4" aria-hidden="true" />
                  <span>{copy.locationSection.whatsappBtn}</span>
                </a>
              )}

              <Button href="/contact" variant="outline" size="md" className="min-h-[44px]">
                {copy.nav.contact}
              </Button>
            </div>
          </div>
        </div>
      </section>

      {/* ── 12. FINAL BOOKING CALL TO ACTION ──────────────────── */}
      <section className="py-9 sm:py-12 bg-[#10243A] text-white">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-5">
          <div className="space-y-1 max-w-xl">
            <h2 className="font-heading text-xl sm:text-3xl font-extrabold text-white">
              {copy.finalCta.heading}
            </h2>
            <p className="text-xs sm:text-sm text-[#CBD5E1]">{copy.finalCta.subheading}</p>
          </div>
          <div className="flex flex-col xs:flex-row gap-2.5 shrink-0 w-full md:w-auto">
            <Button
              href="/book"
              variant="accent"
              size="lg"
              className="min-h-[46px] flex-1 md:flex-none justify-center"
            >
              {copy.finalCta.bookBtn}
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Button>
            <Link
              href="/track"
              className="inline-flex items-center justify-center gap-2 rounded-md border border-[#334E6F] bg-[#16304C] hover:bg-[#1E3F63] text-white text-sm font-semibold px-5 min-h-[46px] transition-colors flex-1 md:flex-none whitespace-nowrap"
            >
              {copy.finalCta.trackBtn}
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
