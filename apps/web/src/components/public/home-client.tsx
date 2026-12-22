'use client';

import * as React from 'react';
import Image from 'next/image';
import Link from 'next/link';
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  ChevronDown,
  Clock,
  ExternalLink,
  MapPin,
  MessageCircle,
  Navigation,
  Phone,
  Search,
  ShieldCheck,
  Wrench,
} from 'lucide-react';
import { getWhatsAppEnquiryUrl, WORKSHOP_CONFIG } from '@/lib/config';
import { GALLERY_ITEMS, HAS_GENUINE_WORKSHOP_PHOTOS } from '@/lib/gallery-data';
import {
  CUSTOMER_FAQS,
  VERIFIED_BRANDS_LIST,
  WORKSHOP_SERVICE_CATALOG,
} from '@/lib/i18n/public-translations';
import { useLanguage } from '@/components/public/language-context';

export function HomeClient() {
  const { lang, copy } = useLanguage();
  const featuredServices = WORKSHOP_SERVICE_CATALOG.slice(0, 6);
  const galleryStrip = GALLERY_ITEMS.slice(0, 3);
  const whatsappUrl = getWhatsAppEnquiryUrl(lang);

  return (
    <div className="flex flex-col bilingual-copy bg-[#FAF6EF] text-[#111D2C]">
      {/* ── 1. ORIGINAL GEOMETRIC HERO (Navy · Ivory · Copper · Light Blue) ── */}
      <section className="relative overflow-clip bg-[#0C1B2E] text-[#FAF6EF] border-b border-[#1E3552]">
        {/* Architectural Blueprint Grid + Geometric Facets */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 srm-home-blueprint opacity-90"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 right-0 w-[56%] h-[130%] bg-gradient-to-bl from-[#163150]/85 via-[#10243A]/40 to-transparent"
          style={{ clipPath: 'polygon(24% 0, 100% 0, 100% 100%, 0 100%)' }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute bottom-0 inset-x-0 h-px bg-gradient-to-r from-transparent via-[#93C5E8]/40 to-transparent"
        />

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 lg:py-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
            {/* Hero Editorial Copy Column */}
            <div className="lg:col-span-6 space-y-5 srm-hero-enter">
              <div className="inline-flex items-center gap-2 rounded-full border border-[#93C5E8]/30 bg-[#163150]/80 px-3.5 py-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#DCECF7]">
                <span className="h-1.5 w-1.5 rounded-full bg-[#D98A63]" aria-hidden="true" />
                <span>{copy.hero.eyebrow}</span>
              </div>

              <div className="space-y-2.5">
                <h1 className="font-heading text-[clamp(1.9rem,1.25rem+2.6vw,3.15rem)] font-extrabold text-[#FAF6EF] tracking-[-0.025em] leading-[1.1]">
                  {copy.hero.headline}
                </h1>
                <p
                  lang="hi"
                  className="font-devanagari text-base sm:text-xl font-bold text-[#E4A582] tracking-normal"
                >
                  {copy.hero.hindiTagline}
                </p>
              </div>

              <p className="text-sm sm:text-[15px] text-[#CBD8E6] leading-relaxed max-w-xl">
                {copy.hero.subheadline}
              </p>

              {/* Primary Copper CTA + Secondary Navy/Light-Blue Outline CTA */}
              <div className="flex flex-col xs:flex-row flex-wrap items-stretch xs:items-center gap-3 pt-1">
                <Link
                  href="/book"
                  prefetch={true}
                  className="inline-flex items-center justify-center gap-2 rounded-md bg-[#B4532A] hover:bg-[#96411E] active:bg-[#7C3315] text-[#FAF6EF] font-semibold text-sm px-6 min-h-[48px] shadow-sm transition-colors duration-150"
                >
                  <span>{copy.hero.ctaBook}</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </Link>
                <Link
                  href="/track"
                  prefetch={true}
                  className="inline-flex items-center justify-center gap-2 rounded-md border border-[#93C5E8]/40 bg-[#10243A]/75 hover:bg-[#163150] hover:border-[#93C5E8]/70 text-[#FAF6EF] font-semibold text-sm px-5 min-h-[48px] transition-colors duration-150"
                >
                  <Search className="w-4 h-4 text-[#93C5E8]" aria-hidden="true" />
                  <span>{copy.hero.ctaTrack}</span>
                </Link>
              </div>

              {/* Direct Call / WhatsApp / Google Maps Strip */}
              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-semibold pt-0.5">
                {WORKSHOP_CONFIG.hasVerifiedPhone ? (
                  <a
                    href={`tel:${WORKSHOP_CONFIG.phone.replace(/\s+/g, '')}`}
                    className="inline-flex items-center gap-1.5 text-[#FAF6EF] hover:text-[#E4A582] py-1 transition-colors"
                  >
                    <Phone className="w-4 h-4 text-[#D98A63]" aria-hidden="true" />
                    <span>
                      {copy.hero.ctaCall}: {WORKSHOP_CONFIG.phone}
                    </span>
                  </a>
                ) : (
                  <Link
                    href="/contact#workshop-desk"
                    className="inline-flex items-center gap-1.5 text-[#FAF6EF] hover:text-[#E4A582] py-1 transition-colors"
                  >
                    <Phone className="w-4 h-4 text-[#D98A63]" aria-hidden="true" />
                    <span>{copy.hero.ctaContact}</span>
                  </Link>
                )}

                {WORKSHOP_CONFIG.hasVerifiedWhatsapp && (
                  <a
                    href={whatsappUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-[#86EFAC] hover:underline py-1"
                  >
                    <MessageCircle className="w-4 h-4" aria-hidden="true" />
                    <span>{copy.hero.ctaWhatsapp}</span>
                  </a>
                )}

                <a
                  href={WORKSHOP_CONFIG.geo.mapsDirectionsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-[#93C5E8] hover:text-[#FAF6EF] py-1 transition-colors"
                >
                  <Navigation className="w-3.5 h-3.5 text-[#D98A63]" aria-hidden="true" />
                  <span>{copy.hero.ctaMaps}</span>
                </a>
              </div>

              {/* Operational Telemetry Bar */}
              <dl className="grid grid-cols-1 xs:grid-cols-3 gap-4 pt-5 border-t border-[#223B59] text-xs">
                <div className="space-y-0.5">
                  <dt className="text-[11px] uppercase tracking-wider text-[#93C5E8] font-medium">
                    {copy.hero.specHoursLabel}
                  </dt>
                  <dd className="text-[#FAF6EF] font-bold tabular-nums">
                    {copy.hero.specHoursVal}
                  </dd>
                </div>
                <div className="space-y-0.5">
                  <dt className="text-[11px] uppercase tracking-wider text-[#93C5E8] font-medium">
                    {copy.hero.specDaysLabel}
                  </dt>
                  <dd className="text-[#FAF6EF] font-bold">{copy.hero.specDaysVal}</dd>
                </div>
                <div className="space-y-0.5">
                  <dt className="text-[11px] uppercase tracking-wider text-[#E4A582] font-medium">
                    {lang === 'hi' ? 'शुक्रवार' : 'Friday'}
                  </dt>
                  <dd className="text-[#DCECF7] font-semibold">{copy.hero.specFriNote}</dd>
                </div>
              </dl>
            </div>

            {/* Hero Geometric Photography Column (LCP Priority) */}
            <div className="lg:col-span-6 srm-hero-enter-delayed">
              <div className="relative p-2 sm:p-3">
                {/* Geometric Corner Brackets (Copper & Light Blue) */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute top-0 left-0 w-14 h-14 border-t-2 border-l-2 border-[#D98A63]"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute bottom-0 right-0 w-14 h-14 border-b-2 border-r-2 border-[#93C5E8]/70"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none hidden sm:block absolute -inset-x-1 top-6 bottom-6 border border-[#93C5E8]/15"
                />

                <figure className="relative srm-chamfer-frame bg-[#10243A] border border-[#223B59] shadow-2xl">
                  <div className="relative aspect-[16/10] w-full">
                    <Image
                      src="/images/homepage/hero-bay.jpg"
                      alt={copy.hero.heroAlt}
                      fill
                      priority
                      fetchPriority="high"
                      sizes="(max-width: 1024px) 100vw, 50vw"
                      className="object-cover"
                    />
                    <div
                      aria-hidden="true"
                      className="absolute inset-0 bg-gradient-to-t from-[#0C1B2E]/70 via-transparent to-[#0C1B2E]/10"
                    />
                  </div>
                  <figcaption className="px-4 sm:px-5 py-3 bg-[#10243A] border-t border-[#223B59] text-[11px] sm:text-xs text-[#CBD8E6] flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-2">
                      <ShieldCheck className="w-3.5 h-3.5 text-[#D98A63] shrink-0" aria-hidden="true" />
                      <span>{copy.hero.heroCaption}</span>
                    </span>
                    <span className="font-semibold text-[#FAF6EF] bg-[#163150] border border-[#93C5E8]/25 px-2.5 py-0.5 rounded">
                      Shantipuram, Prayagraj
                    </span>
                  </figcaption>
                </figure>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── 2. CUSTOMER TRUST & SERVICE PILLARS (Warm Ivory Band) ── */}
      <section className="py-10 sm:py-14 bg-[#FAF6EF] border-b border-[#E2D9CB]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6 srm-scroll-reveal">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-3">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#B4532A]">
                {copy.trust.eyebrow}
              </p>
              <h2 className="font-heading text-2xl sm:text-3xl font-extrabold text-[#10243A] mt-1">
                {copy.trust.heading}
              </h2>
            </div>
            <div className="hidden md:flex items-center gap-2 text-xs font-semibold text-[#4C5B6E]">
              <span className="h-2 w-2 rounded-full bg-[#5B9BD5]" aria-hidden="true" />
              <span>
                {lang === 'hi'
                  ? 'प्रत्येक वाहन के लिए डिजिटल जॉब कार्ड'
                  : 'Digital job card transparency on every visit'}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {copy.trust.items.map((item, idx) => (
              <article
                key={item.title}
                className="group rounded-lg border border-[#E2D9CB] bg-[#FFFDF9] p-5 space-y-2.5 shadow-[0_1px_2px_rgba(16,36,58,0.04)] hover:border-[#5B9BD5]/60 hover:-translate-y-0.5 transition-[transform,border-color,box-shadow] duration-200"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[11px] font-bold tracking-wider text-[#B4532A] bg-[#FAF0E8] border border-[#E4C2AE] px-2 py-0.5 rounded tabular-nums">
                    0{idx + 1}
                  </span>
                  <Check
                    className="w-4 h-4 text-[#5B9BD5] group-hover:text-[#B4532A] transition-colors"
                    aria-hidden="true"
                  />
                </div>
                <h3 className="font-heading text-base font-bold text-[#10243A] leading-snug">
                  {item.title}
                </h3>
                <p className="text-xs sm:text-[13px] text-[#4C5B6E] leading-relaxed">
                  {item.desc}
                </p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* ── 3. ELEGANT SERVICE CARDS (Soft Warm Ivory Band) ─────── */}
      <section className="py-12 sm:py-16 bg-[#F3ECE0] border-b border-[#E2D9CB]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8 srm-scroll-reveal">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5">
            <div className="space-y-2 max-w-2xl">
              <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#B4532A]">
                {copy.homeServices.eyebrow}
              </p>
              <h2 className="font-heading text-2xl sm:text-4xl font-extrabold text-[#10243A] leading-tight">
                {copy.homeServices.heading}
              </h2>
              <p className="text-xs sm:text-sm text-[#4C5B6E] leading-relaxed">
                {copy.homeServices.intro}
              </p>
            </div>

            <div className="shrink-0">
              <Link
                href="/services"
                prefetch={true}
                className="inline-flex items-center justify-center gap-2 rounded-md border border-[#10243A]/20 bg-[#FFFDF9] hover:bg-[#10243A] text-[#10243A] hover:text-[#FAF6EF] font-semibold text-xs sm:text-sm px-5 min-h-[44px] transition-colors duration-150"
              >
                <span>{copy.homeServices.viewAll}</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {featuredServices.map((srv) => {
              const loc = srv[lang];
              return (
                <article
                  key={srv.id}
                  className="group flex flex-col rounded-lg border border-[#E2D9CB] bg-[#FFFDF9] overflow-hidden shadow-[0_2px_8px_rgba(16,36,58,0.04)] hover:border-[#B4532A]/50 hover:shadow-[0_10px_24px_rgba(16,36,58,0.08)] transition-[border-color,box-shadow] duration-200"
                >
                  <div className="relative aspect-[16/10] w-full bg-[#10243A] overflow-clip">
                    <Image
                      src={srv.imageUrl}
                      alt={loc.imageAlt}
                      fill
                      loading="lazy"
                      sizes="(max-width: 768px) 100vw, (max-width: 1024px) 50vw, 33vw"
                      className="object-cover group-hover:scale-[1.03] transition-transform duration-300"
                    />
                    <div
                      aria-hidden="true"
                      className="absolute inset-0 bg-gradient-to-t from-[#0C1B2E]/55 via-transparent to-transparent"
                    />
                    <span className="absolute bottom-3 left-3 inline-flex items-center gap-1.5 rounded bg-[#FAF6EF]/95 border border-[#DCECF7] px-2.5 py-1 text-[11px] font-bold text-[#10243A] shadow-sm">
                      <Wrench className="w-3 h-3 text-[#B4532A]" aria-hidden="true" />
                      {loc.categoryLabel}
                    </span>
                  </div>

                  <div className="flex-1 p-5 flex flex-col justify-between gap-4">
                    <div className="space-y-2">
                      <h3 className="font-heading text-lg font-bold text-[#10243A] group-hover:text-[#B4532A] transition-colors">
                        {loc.name}
                      </h3>
                      <p className="text-xs sm:text-[13px] text-[#4C5B6E] leading-relaxed">
                        {loc.summary}
                      </p>
                      <p className="text-[11px] font-semibold text-[#3B6D96] bg-[#EDF5FB] border border-[#CFE3F3] rounded px-2.5 py-1.5">
                        {loc.interval}
                      </p>
                    </div>

                    <div className="pt-2 border-t border-[#ECE4D7]">
                      <Link
                        href={`/book?service=${encodeURIComponent(srv.id)}`}
                        prefetch={true}
                        className="inline-flex items-center justify-between w-full rounded-md bg-[#FAF6EF] hover:bg-[#10243A] text-[#10243A] hover:text-[#FAF6EF] border border-[#DCD2C2] hover:border-[#10243A] px-3.5 min-h-[42px] text-xs font-bold transition-colors duration-150"
                      >
                        <span>{copy.homeServices.estimateAction}</span>
                        <ArrowRight className="w-3.5 h-3.5 text-[#B4532A] group-hover:translate-x-0.5 transition-transform" aria-hidden="true" />
                      </Link>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      {/* ── 4. INTRODUCTION TO SHREE RAM MOTORS (Warm Ivory Band) ─ */}
      <section className="py-12 sm:py-16 bg-[#FAF6EF] border-b border-[#E2D9CB]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center srm-scroll-reveal">
          <div className="lg:col-span-5">
            <div className="relative p-2">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute top-0 left-0 w-10 h-10 border-t-2 border-l-2 border-[#B4532A]"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute bottom-0 right-0 w-10 h-10 border-b-2 border-r-2 border-[#5B9BD5]"
              />
              <div className="relative aspect-[4/3] w-full rounded-lg overflow-clip border border-[#D8CEBE] bg-[#10243A] shadow-md">
                <Image
                  src="/images/workshop/hydraulic-lift-bay.webp"
                  alt={
                    lang === 'hi'
                      ? 'श्री राम मोटर्स के कवर्ड सर्विस शेड में हाइड्रोलिक लिफ्ट पर कार सर्विसिंग का दृश्य'
                      : 'Authentic view of Shree Ram Motors covered workshop bay with 2-post hydraulic lift in Prayagraj'
                  }
                  fill
                  loading="lazy"
                  sizes="(max-width: 1024px) 100vw, 42vw"
                  className="object-cover"
                />
              </div>
            </div>
          </div>

          <div className="lg:col-span-7 space-y-4">
            <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#B4532A]">
              {copy.introSection.eyebrow}
            </p>
            <h2 className="font-heading text-2xl sm:text-3xl lg:text-4xl font-extrabold text-[#10243A] leading-tight">
              {copy.introSection.heading}
            </h2>
            <div className="space-y-3 text-sm text-[#4C5B6E] leading-relaxed">
              <p>{copy.introSection.p1}</p>
              <p>{copy.introSection.p2}</p>
            </div>
            <div className="pt-2 flex flex-wrap items-center gap-4">
              <Link
                href="/about"
                prefetch={true}
                className="inline-flex items-center gap-2 rounded-md bg-[#10243A] hover:bg-[#1A3554] text-[#FAF6EF] text-xs sm:text-sm font-semibold px-5 min-h-[44px] transition-colors"
              >
                <span>{copy.introSection.linkAbout}</span>
                <ArrowRight className="w-4 h-4 text-[#E4A582]" aria-hidden="true" />
              </Link>
              <Link
                href="/track"
                prefetch={true}
                className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-bold text-[#B4532A] hover:text-[#7C3315] py-2 transition-colors"
              >
                <span>{copy.hero.ctaTrack}</span>
                <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* ── 5. MULTI-BRAND CAPABILITY & 4-STEP BOOKING RAIL (Navy Band) ─ */}
      <section className="py-12 sm:py-16 bg-[#0C1B2E] text-[#FAF6EF] border-b border-[#1E3552]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12 srm-scroll-reveal">
          {/* Brands Serviced */}
          <div className="space-y-4">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-2">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#E4A582]">
                  {copy.brandsSection.eyebrow}
                </p>
                <h2 className="font-heading text-xl sm:text-3xl font-extrabold text-[#FAF6EF] mt-1">
                  {copy.brandsSection.heading}
                </h2>
              </div>
            </div>

            <div className="flex flex-wrap gap-2.5">
              {VERIFIED_BRANDS_LIST.map((brand) => (
                <span
                  key={brand}
                  className="rounded-md border border-[#93C5E8]/25 bg-[#132944] px-3.5 py-2 text-xs sm:text-sm font-semibold text-[#DCECF7] hover:border-[#D98A63]/60 transition-colors"
                >
                  {brand}
                </span>
              ))}
            </div>

            <p className="text-[11px] text-[#93AFCB] leading-relaxed">
              {copy.brandsSection.note}
            </p>
          </div>

          <div className="h-px bg-gradient-to-r from-[#D98A63]/40 via-[#93C5E8]/30 to-transparent" />

          {/* 4-Step Booking Process Rail */}
          <div className="space-y-6">
            <div className="max-w-2xl">
              <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#93C5E8]">
                {copy.processSection.eyebrow}
              </p>
              <h2 className="font-heading text-xl sm:text-3xl font-extrabold text-[#FAF6EF] mt-1">
                {copy.processSection.heading}
              </h2>
            </div>

            <ol className="grid grid-cols-1 md:grid-cols-4 gap-4">
              {copy.processSection.steps.map((item) => (
                <li
                  key={item.step}
                  className="rounded-lg border border-[#223B59] bg-[#10243A]/90 p-5 space-y-2.5 hover:border-[#D98A63]/50 transition-colors"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-bold text-[#FAF6EF] bg-[#B4532A] px-2.5 py-0.5 rounded tabular-nums">
                      {item.step}
                    </span>
                    <span className="h-px flex-1 bg-[#223B59]" aria-hidden="true" />
                  </div>
                  <h3 className="font-heading text-sm sm:text-base font-bold text-[#FAF6EF]">
                    {item.title}
                  </h3>
                  <p className="text-xs text-[#BFD1E4] leading-relaxed">{item.detail}</p>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </section>

      {/* ── 6. WORKSHOP GALLERY STRIP (Warm Ivory Band) ─────────── */}
      <section className="py-12 sm:py-16 bg-[#FAF6EF] border-b border-[#E2D9CB]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-5 srm-scroll-reveal">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#B4532A]">
                {copy.galleryStrip.eyebrow}
              </p>
              <h2 className="font-heading text-2xl sm:text-3xl font-extrabold text-[#10243A] mt-1">
                {copy.galleryStrip.heading}
              </h2>
            </div>
            <Link
              href="/gallery"
              prefetch={true}
              className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-bold text-[#10243A] hover:text-[#B4532A] py-1 transition-colors"
            >
              <span>{copy.galleryStrip.viewAll}</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Link>
          </div>

          {!HAS_GENUINE_WORKSHOP_PHOTOS && (
            <p className="text-xs text-[#4C5B6E] rounded-md border border-[#D8CEBE] bg-[#F3ECE0] px-3.5 py-2.5">
              {copy.galleryStrip.illustrativeBanner}
            </p>
          )}

          <div className="flex overflow-x-auto snap-x snap-mandatory gap-4 pb-2 md:grid md:grid-cols-3 md:gap-5 md:overflow-visible md:pb-0">
            {galleryStrip.map((item) => (
              <Link
                key={item.id}
                href="/gallery"
                prefetch={true}
                className="w-[78vw] sm:w-[46vw] md:w-auto shrink-0 snap-start group rounded-lg border border-[#E2D9CB] bg-[#FFFDF9] overflow-hidden shadow-sm hover:border-[#B4532A]/60 hover:shadow-md transition-[border-color,box-shadow] duration-200"
              >
                <div className="relative aspect-[16/10] w-full bg-[#10243A] overflow-clip">
                  <Image
                    src={item.imageUrl}
                    alt={lang === 'hi' ? item.altHi : item.alt}
                    fill
                    loading="lazy"
                    sizes="(max-width: 768px) 78vw, 33vw"
                    className="object-cover group-hover:scale-[1.03] transition-transform duration-300"
                  />
                </div>
                <div className="p-4 space-y-1">
                  <span className="inline-block text-[10px] font-bold uppercase tracking-wider text-[#B4532A]">
                    {lang === 'hi' ? item.categoryLabelHi : item.categoryLabel}
                  </span>
                  <h3 className="font-heading text-sm sm:text-base font-bold text-[#10243A] group-hover:text-[#B4532A] transition-colors">
                    {lang === 'hi' ? item.titleHi : item.title}
                  </h3>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* ── 7. VERIFIED LOCAL LISTING & CUSTOMER FAQ (Soft Ivory) ─ */}
      <section className="py-12 sm:py-16 bg-[#F3ECE0] border-b border-[#E2D9CB]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10 srm-scroll-reveal">
          {/* Verified Justdial Card */}
          <div className="rounded-lg border border-[#D8CEBE] bg-[#FFFDF9] p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-5 shadow-sm">
            <div className="space-y-2 max-w-2xl">
              <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#B4532A]">
                {copy.reviewsSection.eyebrow}
              </p>
              <h2 className="font-heading text-xl sm:text-2xl font-extrabold text-[#10243A]">
                {copy.reviewsSection.heading}
              </h2>
              <p className="text-xs sm:text-sm text-[#4C5B6E] leading-relaxed">
                {copy.reviewsSection.description}
              </p>
              <ul className="pt-1 flex flex-col sm:flex-row gap-2.5 sm:gap-5 text-xs text-[#10243A] font-medium">
                <li className="inline-flex items-center gap-1.5">
                  <Check className="w-4 h-4 text-[#B4532A] shrink-0" aria-hidden="true" />
                  <span>{copy.reviewsSection.verifiedPoint1}</span>
                </li>
                <li className="inline-flex items-center gap-1.5">
                  <Check className="w-4 h-4 text-[#5B9BD5] shrink-0" aria-hidden="true" />
                  <span>{copy.reviewsSection.verifiedPoint2}</span>
                </li>
              </ul>
            </div>
            <div className="shrink-0">
              <a
                href={WORKSHOP_CONFIG.justdialListing.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 rounded-md border border-[#10243A]/20 bg-[#EDF5FB] hover:bg-[#DCECF7] text-[#10243A] text-xs sm:text-sm font-bold px-5 min-h-[46px] w-full sm:w-auto transition-colors"
              >
                <span>{copy.reviewsSection.ctaListing}</span>
                <ExternalLink className="w-3.5 h-3.5 text-[#B4532A]" aria-hidden="true" />
              </a>
            </div>
          </div>

          {/* Customer FAQ Accordion */}
          <div className="max-w-4xl mx-auto space-y-4">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#B4532A]">
                {copy.faqSection.eyebrow}
              </p>
              <h2 className="font-heading text-2xl sm:text-3xl font-extrabold text-[#10243A] mt-1">
                {copy.faqSection.heading}
              </h2>
            </div>

            <div className="rounded-lg border border-[#E2D9CB] bg-[#FFFDF9] divide-y divide-[#ECE4D7] px-5 sm:px-6">
              {CUSTOMER_FAQS.map((faq, idx) => (
                <details key={idx} name="srm-home-faq" className="srm-faq group py-3.5">
                  <summary className="flex items-center justify-between gap-4 cursor-pointer text-xs sm:text-sm font-bold text-[#10243A] py-1">
                    <span>{lang === 'hi' ? faq.qHi : faq.qEn}</span>
                    <ChevronDown
                      className="srm-faq-chevron w-4 h-4 text-[#B4532A] shrink-0 transition-transform duration-150"
                      aria-hidden="true"
                    />
                  </summary>
                  <p className="text-xs sm:text-sm text-[#4C5B6E] leading-relaxed pt-2 pr-6">
                    {lang === 'hi' ? faq.aHi : faq.aEn}
                  </p>
                </details>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ── 8. WORKSHOP LOCATION & CONTACT (Warm Ivory Band) ─────── */}
      <section className="py-10 sm:py-14 bg-[#FAF6EF] border-b border-[#E2D9CB]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 srm-scroll-reveal">
          <div className="rounded-lg border border-[#D8CEBE] bg-[#FFFDF9] p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center shadow-sm">
            <div className="lg:col-span-8 space-y-4">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#B4532A]">
                  {copy.locationSection.eyebrow}
                </p>
                <h2 className="font-heading text-xl sm:text-2xl font-extrabold text-[#10243A] mt-1">
                  {copy.locationSection.heading}
                </h2>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs sm:text-[13px]">
                <div className="flex items-start gap-2.5">
                  <MapPin className="w-4 h-4 text-[#B4532A] shrink-0 mt-0.5" aria-hidden="true" />
                  <div>
                    <span className="font-bold text-[#10243A] block">
                      {copy.locationSection.addressLabel}
                    </span>
                    <span className="text-[#4C5B6E] leading-relaxed block mt-0.5">
                      {WORKSHOP_CONFIG.address}
                    </span>
                  </div>
                </div>

                <div className="flex items-start gap-2.5">
                  <Clock className="w-4 h-4 text-[#5B9BD5] shrink-0 mt-0.5" aria-hidden="true" />
                  <div>
                    <span className="font-bold text-[#10243A] block">
                      {copy.locationSection.hoursLabel}
                    </span>
                    <span className="text-[#10243A] font-medium block mt-0.5">
                      {lang === 'hi'
                        ? WORKSHOP_CONFIG.operatingHours.weekdaysHi
                        : WORKSHOP_CONFIG.operatingHours.weekdays}
                    </span>
                    <span className="text-[#4C5B6E] block">
                      {lang === 'hi'
                        ? WORKSHOP_CONFIG.operatingHours.fridayHi
                        : WORKSHOP_CONFIG.operatingHours.friday}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            <div className="lg:col-span-4 flex flex-col gap-2.5">
              <a
                href={WORKSHOP_CONFIG.geo.mapsDirectionsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 rounded-md bg-[#10243A] hover:bg-[#1A3554] text-[#FAF6EF] text-xs sm:text-sm font-bold px-4 min-h-[44px] transition-colors"
              >
                <Navigation className="w-4 h-4 text-[#E4A582]" aria-hidden="true" />
                <span>{copy.locationSection.mapsBtn}</span>
              </a>

              {WORKSHOP_CONFIG.hasVerifiedWhatsapp && (
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-2 rounded-md border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-[#15803D] text-xs sm:text-sm font-bold px-4 min-h-[44px] transition-colors"
                >
                  <MessageCircle className="w-4 h-4" aria-hidden="true" />
                  <span>{copy.locationSection.whatsappBtn}</span>
                </a>
              )}

              <Link
                href="/contact"
                prefetch={true}
                className="inline-flex items-center justify-center rounded-md border border-[#D8CEBE] bg-[#FAF6EF] hover:bg-[#F3ECE0] text-[#10243A] text-xs sm:text-sm font-bold px-4 min-h-[44px] transition-colors"
              >
                {copy.nav.contact}
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* ── 9. FINAL BOOKING CALL TO ACTION (Deep Navy Band) ────── */}
      <section className="py-12 sm:py-14 bg-[#0C1B2E] text-[#FAF6EF] border-t border-[#1E3552]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="space-y-1.5 max-w-xl">
            <h2 className="font-heading text-2xl sm:text-3xl font-extrabold text-[#FAF6EF]">
              {copy.finalCta.heading}
            </h2>
            <p className="text-xs sm:text-sm text-[#BFD1E4]">{copy.finalCta.subheading}</p>
          </div>
          <div className="flex flex-col xs:flex-row gap-3 shrink-0 w-full md:w-auto">
            <Link
              href="/book"
              prefetch={true}
              className="inline-flex items-center justify-center gap-2 rounded-md bg-[#B4532A] hover:bg-[#96411E] text-[#FAF6EF] text-sm font-semibold px-6 min-h-[48px] flex-1 md:flex-none transition-colors"
            >
              <span>{copy.finalCta.bookBtn}</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Link>
            <Link
              href="/track"
              prefetch={true}
              className="inline-flex items-center justify-center gap-2 rounded-md border border-[#93C5E8]/40 bg-[#163150] hover:bg-[#1E3F63] text-[#FAF6EF] text-sm font-semibold px-5 min-h-[48px] flex-1 md:flex-none whitespace-nowrap transition-colors"
            >
              {copy.finalCta.trackBtn}
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
