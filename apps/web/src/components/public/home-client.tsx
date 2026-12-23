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
  Pause,
  Phone,
  Play,
  Search,
  Star,
  Wrench,
} from 'lucide-react';
import type { PublicTestimonialDto } from '@/lib/domain-types';
import { getWhatsAppEnquiryUrl, WORKSHOP_CONFIG } from '@/lib/config';
import { GALLERY_ITEMS, HAS_GENUINE_WORKSHOP_PHOTOS } from '@/lib/gallery-data';
import {
  CUSTOMER_FAQS,
  VERIFIED_BRANDS_LIST,
  WORKSHOP_SERVICE_CATALOG,
} from '@/lib/i18n/public-translations';
import { useLanguage } from '@/components/public/language-context';

const HERO_POSTER = {
  src: '/images/hero/01-service-lift.webp',
  altEn: 'Shree Ram Motors hydraulic lift service bay with a car raised for inspection',
  altHi: 'श्री राम मोटर्स के हाइड्रोलिक लिफ्ट सर्विस बे में जांच के लिए लगी कार',
} as const;

type NavigatorConnection = {
  saveData?: boolean;
  effectiveType?: string;
  addEventListener?: (type: string, listener: () => void) => void;
  removeEventListener?: (type: string, listener: () => void) => void;
};

export function HomeClient() {
  const { lang, copy } = useLanguage();
  const featuredServices = WORKSHOP_SERVICE_CATALOG.slice(0, 6);
  const galleryStrip = GALLERY_ITEMS.slice(0, 3);
  const whatsappUrl = getWhatsAppEnquiryUrl(lang);
  const [testimonials, setTestimonials] = React.useState<PublicTestimonialDto[]>([]);

  React.useEffect(() => {
    let active = true;
    fetch('/api/testimonials', { cache: 'no-store' })
      .then((r) => r.json())
      .then((json) => {
        if (active && json?.success && Array.isArray(json.data?.items)) {
          setTestimonials(json.data.items);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const videoRef = React.useRef<HTMLVideoElement | null>(null);
  const [isClientReady, setIsClientReady] = React.useState(false);
  const [shouldSkipVideo, setShouldSkipVideo] = React.useState(false);
  const [userEnabledVideo, setUserEnabledVideo] = React.useState(false);
  const [videoError, setVideoError] = React.useState(false);
  const [videoHasPlayed, setVideoHasPlayed] = React.useState(false);
  const [isPlaying, setIsPlaying] = React.useState(false);

  React.useEffect(() => {
    const nav = navigator as Navigator & { connection?: NavigatorConnection };
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');

    const evaluateConditions = () => {
      const reducedMotion = mq.matches;
      const saveData = Boolean(nav.connection?.saveData);
      const effectiveType = nav.connection?.effectiveType ?? '';
      const slowConnection = effectiveType === 'slow-2g' || effectiveType === '2g';
      setShouldSkipVideo(reducedMotion || saveData || slowConnection);
    };

    evaluateConditions();
    setIsClientReady(true);

    mq.addEventListener?.('change', evaluateConditions);
    nav.connection?.addEventListener?.('change', evaluateConditions);
    return () => {
      mq.removeEventListener?.('change', evaluateConditions);
      nav.connection?.removeEventListener?.('change', evaluateConditions);
    };
  }, []);

  const shouldRenderVideo =
    isClientReady && !videoError && (userEnabledVideo || !shouldSkipVideo);

  const showPosterOrFallback = !shouldRenderVideo || !videoHasPlayed;

  const handleTogglePlayPause = () => {
    if (!shouldRenderVideo) {
      setUserEnabledVideo(true);
      window.requestAnimationFrame(() => {
        const el = videoRef.current;
        if (el && el.paused) {
          el.play().catch(() => {
            setIsPlaying(false);
          });
        }
      });
      return;
    }

    const el = videoRef.current;
    if (!el) return;

    if (el.paused) {
      el.play().catch(() => {
        setIsPlaying(false);
      });
    } else {
      el.pause();
    }
  };

  return (
    <div className="flex flex-col bilingual-copy bg-[#F5F6F8] text-[#1F2937]">
      {/* ── 1. FULL-WIDTH CINEMATIC HERO VIDEO & FALLBACKS (Navy · White · Orange) ── */}
      <section className="relative overflow-x-clip bg-[#10243A] text-white border-b border-[#1E3A5F] lg:min-h-[600px] xl:min-h-[640px] flex flex-col justify-center">
        {/* Hero Media Layer: 16:9 stacked cleanly above text on mobile (<lg), full-bleed backdrop on desktop (lg+) */}
        <div className="relative aspect-video w-full lg:aspect-auto lg:absolute lg:inset-0 bg-[#0B192B] overflow-hidden">
          {showPosterOrFallback && (
            <Image
              src={HERO_POSTER.src}
              alt={lang === 'hi' ? HERO_POSTER.altHi : HERO_POSTER.altEn}
              fill
              priority
              fetchPriority="high"
              sizes="100vw"
              className="object-cover object-[70%_center] lg:object-[78%_center]"
            />
          )}

          {shouldRenderVideo && (
            <video
              ref={videoRef}
              width={1920}
              height={1080}
              poster="/images/hero/01-service-lift.webp"
              autoPlay
              muted
              loop
              playsInline
              preload="auto"
              onPlaying={() => {
                setIsPlaying(true);
                setVideoHasPlayed(true);
              }}
              onPause={() => setIsPlaying(false)}
              onError={() => {
                setVideoError(true);
                setIsPlaying(false);
                setVideoHasPlayed(false);
              }}
              aria-label={
                lang === 'hi'
                  ? 'श्री राम मोटर्स वर्कशॉप सर्विस बे का वीडियो'
                  : 'Shree Ram Motors workshop service bay video'
              }
              className="absolute inset-0 w-full h-full object-cover object-[70%_center] lg:object-[78%_center]"
            >
              <source src="/images/hero/srm-hero.mp4" type="video/mp4" />
            </video>
          )}

          {/* Desktop Left-to-Right Navy Gradient (keeps car vivid on right side) + Subtle Mobile Bottom Blend */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#10243A]/75 via-transparent to-transparent lg:bg-[linear-gradient(90deg,rgba(11,25,43,0.97)_0%,rgba(11,25,43,0.88)_36%,rgba(11,25,43,0.52)_56%,rgba(11,25,43,0.14)_82%,rgba(11,25,43,0.06)_100%)]"
          />

          {/* Unobtrusive accessible pause/play toggle for background video */}
          {!videoError && (
            <button
              type="button"
              onClick={handleTogglePlayPause}
              aria-label={
                shouldRenderVideo && isPlaying
                  ? lang === 'hi'
                    ? 'पृष्ठभूमि वीडियो रोकें'
                    : 'Pause background video'
                  : lang === 'hi'
                    ? 'पृष्ठभूमि वीडियो चलाएं'
                    : 'Play background video'
              }
              title={
                shouldRenderVideo && isPlaying
                  ? lang === 'hi'
                    ? 'वीडियो रोकें'
                    : 'Pause video'
                  : lang === 'hi'
                    ? 'वीडियो चलाएं'
                    : 'Play video'
              }
              className="absolute bottom-2.5 right-2.5 lg:bottom-4 lg:right-4 z-20 inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/25 bg-[#0B192B]/55 text-white/85 backdrop-blur-sm transition-colors hover:bg-[#0B192B]/85 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FB923C]"
            >
              {shouldRenderVideo && isPlaying ? (
                <Pause className="w-4 h-4" aria-hidden="true" />
              ) : (
                <Play className="w-4 h-4 translate-x-[0.5px]" aria-hidden="true" />
              )}
            </button>
          )}
        </div>

        {/* Hero Foreground Content */}
        <div className="relative z-10 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-7 sm:py-10 lg:py-14">
          <div className="max-w-xl lg:max-w-[540px] space-y-5 srm-hero-enter">
              <div className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-[#163150]/85 backdrop-blur-sm px-3.5 py-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-100">
                <span className="h-2 w-2 rounded-full bg-[#EA580C]" aria-hidden="true" />
                <span>{copy.hero.eyebrow}</span>
              </div>

              <div className="space-y-2.5">
                <h1 className="font-heading text-[clamp(1.9rem,1.25rem+2.6vw,3.15rem)] font-extrabold text-white tracking-[-0.025em] leading-[1.1]">
                  {copy.hero.headline}
                </h1>
                <p
                  lang="hi"
                  className="font-devanagari text-base sm:text-xl font-bold text-[#FB923C] tracking-normal"
                >
                  {copy.hero.hindiTagline}
                </p>
              </div>

              <p className="text-sm sm:text-[15px] text-slate-200 leading-relaxed max-w-xl">
                {copy.hero.subheadline}
              </p>

              {/* Primary Orange CTA + Secondary Outlined Track CTA */}
              <div className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-3 pt-1">
                <Link
                  href="/book"
                  prefetch={true}
                  className="inline-flex items-center justify-center gap-2 rounded-md bg-[#EA580C] hover:bg-[#C2410C] active:bg-[#9A3412] text-white font-semibold text-sm px-6 min-h-[48px] shadow-sm transition-colors duration-150"
                >
                  <span>{copy.hero.ctaBook}</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </Link>
                <Link
                  href="/track"
                  prefetch={true}
                  className="inline-flex items-center justify-center gap-2 rounded-md border border-white/35 bg-[#10243A]/75 hover:bg-[#193656] hover:border-white/60 text-white font-semibold text-sm px-5 min-h-[48px] transition-colors duration-150"
                >
                  <Search className="w-4 h-4 text-[#FB923C]" aria-hidden="true" />
                  <span>{copy.hero.ctaTrack}</span>
                </Link>
              </div>

              {/* Direct Call / WhatsApp / Google Maps Strip */}
              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-semibold pt-0.5">
                {WORKSHOP_CONFIG.hasVerifiedPhone ? (
                  <a
                    href={`tel:${WORKSHOP_CONFIG.phone.replace(/\s+/g, '')}`}
                    className="inline-flex items-center gap-1.5 text-white hover:text-[#FB923C] py-1 transition-colors"
                  >
                    <Phone className="w-4 h-4 text-[#EA580C]" aria-hidden="true" />
                    <span>
                      {copy.hero.ctaCall}: {WORKSHOP_CONFIG.phone}
                    </span>
                  </a>
                ) : (
                  <Link
                    href="/contact#workshop-desk"
                    className="inline-flex items-center gap-1.5 text-white hover:text-[#FB923C] py-1 transition-colors"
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
                  className="inline-flex items-center gap-1.5 text-sky-200 hover:text-white py-1 transition-colors"
                >
                  <Navigation className="w-3.5 h-3.5 text-[#EA580C]" aria-hidden="true" />
                  <span>{copy.hero.ctaMaps}</span>
                </a>
              </div>

              {/* Operational Telemetry Bar */}
              <dl className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-5 border-t border-white/15 text-xs">
                <div className="space-y-0.5">
                  <dt className="text-[11px] uppercase tracking-wider text-slate-300 font-medium">
                    {copy.hero.specHoursLabel}
                  </dt>
                  <dd className="text-white font-bold tabular-nums">
                    {copy.hero.specHoursVal}
                  </dd>
                </div>
                <div className="space-y-0.5">
                  <dt className="text-[11px] uppercase tracking-wider text-slate-300 font-medium">
                    {copy.hero.specDaysLabel}
                  </dt>
                  <dd className="text-white font-bold">{copy.hero.specDaysVal}</dd>
                </div>
                <div className="space-y-0.5">
                  <dt className="text-[11px] uppercase tracking-wider text-[#FB923C] font-medium">
                    {lang === 'hi' ? 'शुक्रवार' : 'Friday'}
                  </dt>
                  <dd className="text-slate-100 font-semibold">{copy.hero.specFriNote}</dd>
                </div>
              </dl>
          </div>
        </div>
      </section>

      {/* ── 2. CUSTOMER TRUST & SERVICE PILLARS (Crisp White Band) ── */}
      <section className="py-10 sm:py-14 bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6 srm-scroll-reveal">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-3">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#C2410C]">
                {copy.trust.eyebrow}
              </p>
              <h2 className="font-heading text-2xl sm:text-3xl font-extrabold text-[#10243A] mt-1">
                {copy.trust.heading}
              </h2>
            </div>
            <div className="hidden md:flex items-center gap-2 text-xs font-semibold text-slate-600">
              <span className="h-2 w-2 rounded-full bg-[#EA580C]" aria-hidden="true" />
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
                className="group rounded-lg border border-slate-200 bg-[#F8FAFC] p-5 space-y-2.5 shadow-[0_1px_2px_rgba(16,36,58,0.04)] hover:border-[#EA580C]/60 hover:-translate-y-0.5 transition-[transform,border-color,box-shadow] duration-200"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[11px] font-bold tracking-wider text-[#C2410C] bg-orange-50 border border-orange-200 px-2 py-0.5 rounded tabular-nums">
                    0{idx + 1}
                  </span>
                  <Check
                    className="w-4 h-4 text-[#10243A] group-hover:text-[#EA580C] transition-colors"
                    aria-hidden="true"
                  />
                </div>
                <h3 className="font-heading text-base font-bold text-[#10243A] leading-snug">
                  {item.title}
                </h3>
                <p className="text-xs sm:text-[13px] text-slate-600 leading-relaxed">
                  {item.desc}
                </p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* ── 3. SERVICE CARDS (Light Slate-White Band) ────────────── */}
      <section className="py-12 sm:py-16 bg-[#F5F6F8] border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8 srm-scroll-reveal">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5">
            <div className="space-y-2 max-w-2xl">
              <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#C2410C]">
                {copy.homeServices.eyebrow}
              </p>
              <h2 className="font-heading text-2xl sm:text-4xl font-extrabold text-[#10243A] leading-tight">
                {copy.homeServices.heading}
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                {copy.homeServices.intro}
              </p>
            </div>

            <div className="shrink-0">
              <Link
                href="/services"
                prefetch={true}
                className="inline-flex items-center justify-center gap-2 rounded-md border border-[#10243A]/20 bg-white hover:bg-[#10243A] text-[#10243A] hover:text-white font-semibold text-xs sm:text-sm px-5 min-h-[44px] transition-colors duration-150"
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
                  className="group flex flex-col rounded-lg border border-slate-200 bg-white overflow-hidden shadow-[0_2px_8px_rgba(16,36,58,0.04)] hover:border-[#EA580C]/60 hover:shadow-[0_10px_24px_rgba(16,36,58,0.08)] transition-[border-color,box-shadow] duration-200"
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
                      className="absolute inset-0 bg-gradient-to-t from-[#10243A]/55 via-transparent to-transparent"
                    />
                    <span className="absolute bottom-3 left-3 inline-flex items-center gap-1.5 rounded bg-white/95 border border-slate-200 px-2.5 py-1 text-[11px] font-bold text-[#10243A] shadow-sm">
                      <Wrench className="w-3 h-3 text-[#EA580C]" aria-hidden="true" />
                      {loc.categoryLabel}
                    </span>
                  </div>

                  <div className="flex-1 p-5 flex flex-col justify-between gap-4">
                    <div className="space-y-2">
                      <h3 className="font-heading text-lg font-bold text-[#10243A] group-hover:text-[#C2410C] transition-colors">
                        {loc.name}
                      </h3>
                      <p className="text-xs sm:text-[13px] text-slate-600 leading-relaxed">
                        {loc.summary}
                      </p>
                      <p className="text-[11px] font-semibold text-[#10243A] bg-slate-50 border border-slate-200 rounded px-2.5 py-1.5">
                        {loc.interval}
                      </p>
                    </div>

                    <div className="pt-2 border-t border-slate-100">
                      <Link
                        href={`/book?service=${encodeURIComponent(srv.id)}`}
                        prefetch={true}
                        className="inline-flex items-center justify-between w-full rounded-md bg-[#F8FAFC] hover:bg-[#10243A] text-[#10243A] hover:text-white border border-slate-200 hover:border-[#10243A] px-3.5 min-h-[42px] text-xs font-bold transition-colors duration-150"
                      >
                        <span>{copy.homeServices.estimateAction}</span>
                        <ArrowRight
                          className="w-3.5 h-3.5 text-[#EA580C] group-hover:translate-x-0.5 transition-transform"
                          aria-hidden="true"
                        />
                      </Link>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      {/* ── 4. INTRODUCTION TO SHREE RAM MOTORS (Genuine Workshop Photo · White Band) ─ */}
      <section className="py-12 sm:py-16 bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center srm-scroll-reveal">
          <div className="lg:col-span-5">
            <div className="relative p-2">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute top-0 left-0 w-10 h-10 border-t-2 border-l-2 border-[#EA580C]"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute bottom-0 right-0 w-10 h-10 border-b-2 border-r-2 border-[#10243A]"
              />
              <div className="relative aspect-[4/3] w-full rounded-lg overflow-clip border border-slate-200 bg-[#10243A] shadow-md">
                <Image
                  src="/images/workshop/hydraulic-lift-bay.webp"
                  data-srm-photo="hydraulic-lift-bay"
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
            <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#C2410C]">
              {copy.introSection.eyebrow}
            </p>
            <h2 className="font-heading text-2xl sm:text-3xl lg:text-4xl font-extrabold text-[#10243A] leading-tight">
              {copy.introSection.heading}
            </h2>
            <div className="space-y-3 text-sm text-slate-600 leading-relaxed">
              <p>{copy.introSection.p1}</p>
              <p>{copy.introSection.p2}</p>
            </div>
            <div className="pt-2 flex flex-wrap items-center gap-4">
              <Link
                href="/about"
                prefetch={true}
                className="inline-flex items-center gap-2 rounded-md bg-[#10243A] hover:bg-[#193656] text-white text-xs sm:text-sm font-semibold px-5 min-h-[44px] transition-colors"
              >
                <span>{copy.introSection.linkAbout}</span>
                <ArrowRight className="w-4 h-4 text-[#FB923C]" aria-hidden="true" />
              </Link>
              <Link
                href="/track"
                prefetch={true}
                className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-bold text-[#C2410C] hover:text-[#9A3412] py-2 transition-colors"
              >
                <span>{copy.hero.ctaTrack}</span>
                <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* ── 5. MULTI-BRAND CAPABILITY & 4-STEP BOOKING RAIL (Navy Band) ─ */}
      <section className="py-12 sm:py-16 bg-[#10243A] text-white border-b border-[#1E3A5F]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12 srm-scroll-reveal">
          {/* Brands Serviced */}
          <div className="space-y-4">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-2">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#FB923C]">
                  {copy.brandsSection.eyebrow}
                </p>
                <h2 className="font-heading text-xl sm:text-3xl font-extrabold text-white mt-1">
                  {copy.brandsSection.heading}
                </h2>
              </div>
            </div>

            <div className="flex flex-wrap gap-2.5">
              {VERIFIED_BRANDS_LIST.map((brand) => (
                <span
                  key={brand}
                  className="rounded-md border border-white/15 bg-[#163150] px-3.5 py-2 text-xs sm:text-sm font-semibold text-slate-100 hover:border-[#EA580C]/60 transition-colors"
                >
                  {brand}
                </span>
              ))}
            </div>

            <p className="text-[11px] text-slate-300 leading-relaxed">
              {copy.brandsSection.note}
            </p>
          </div>

          <div className="h-px bg-gradient-to-r from-[#EA580C]/50 via-white/20 to-transparent" />

          {/* 4-Step Booking Process Rail */}
          <div className="space-y-6">
            <div className="max-w-2xl">
              <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#FB923C]">
                {copy.processSection.eyebrow}
              </p>
              <h2 className="font-heading text-xl sm:text-3xl font-extrabold text-white mt-1">
                {copy.processSection.heading}
              </h2>
            </div>

            <ol className="grid grid-cols-1 md:grid-cols-4 gap-4">
              {copy.processSection.steps.map((item) => (
                <li
                  key={item.step}
                  className="rounded-lg border border-white/15 bg-[#0C1B2E]/90 p-5 space-y-2.5 hover:border-[#EA580C]/60 transition-colors"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-bold text-white bg-[#EA580C] px-2.5 py-0.5 rounded tabular-nums">
                      {item.step}
                    </span>
                    <span className="h-px flex-1 bg-white/15" aria-hidden="true" />
                  </div>
                  <h3 className="font-heading text-sm sm:text-base font-bold text-white">
                    {item.title}
                  </h3>
                  <p className="text-xs text-slate-300 leading-relaxed">{item.detail}</p>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </section>

      {/* ── 6. WORKSHOP GALLERY STRIP (Genuine Photos · White Band) ─ */}
      <section className="py-12 sm:py-16 bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-5 srm-scroll-reveal">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#C2410C]">
                {copy.galleryStrip.eyebrow}
              </p>
              <h2 className="font-heading text-2xl sm:text-3xl font-extrabold text-[#10243A] mt-1">
                {copy.galleryStrip.heading}
              </h2>
            </div>
            <Link
              href="/gallery"
              prefetch={true}
              className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-bold text-[#10243A] hover:text-[#C2410C] py-1 transition-colors"
            >
              <span>{copy.galleryStrip.viewAll}</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Link>
          </div>

          {!HAS_GENUINE_WORKSHOP_PHOTOS && (
            <p className="text-xs text-slate-600 rounded-md border border-slate-200 bg-[#F5F6F8] px-3.5 py-2.5">
              {copy.galleryStrip.illustrativeBanner}
            </p>
          )}

          <div className="flex overflow-x-auto snap-x snap-mandatory gap-4 pb-2 md:grid md:grid-cols-3 md:gap-5 md:overflow-visible md:pb-0">
            {galleryStrip.map((item) => (
              <Link
                key={item.id}
                href="/gallery"
                prefetch={true}
                className="w-[78vw] sm:w-[46vw] md:w-auto shrink-0 snap-start group rounded-lg border border-slate-200 bg-[#F8FAFC] overflow-hidden shadow-sm hover:border-[#EA580C]/60 hover:shadow-md transition-[border-color,box-shadow] duration-200"
              >
                <div className="relative aspect-[16/10] w-full bg-[#10243A] overflow-clip">
                  <Image
                    src={item.imageUrl}
                    data-srm-photo={item.imageUrl.split('/').pop()?.split('.')[0]}
                    alt={lang === 'hi' ? item.altHi : item.alt}
                    fill
                    loading="lazy"
                    sizes="(max-width: 768px) 78vw, 33vw"
                    className="object-cover group-hover:scale-[1.03] transition-transform duration-300"
                  />
                </div>
                <div className="p-4 space-y-1">
                  <span className="inline-block text-[10px] font-bold uppercase tracking-wider text-[#C2410C]">
                    {lang === 'hi' ? item.categoryLabelHi : item.categoryLabel}
                  </span>
                  <h3 className="font-heading text-sm sm:text-base font-bold text-[#10243A] group-hover:text-[#C2410C] transition-colors">
                    {lang === 'hi' ? item.titleHi : item.title}
                  </h3>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* ── 7. VERIFIED LOCAL LISTING & CUSTOMER FAQ (Soft Gray-White) ─ */}
      <section className="py-12 sm:py-16 bg-[#F5F6F8] border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10 srm-scroll-reveal">
          {testimonials.length > 0 && (
            <div className="space-y-5">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#C2410C]">
                  {lang === 'hi' ? 'सत्यापित ग्राहक समीक्षाएँ' : 'Verified Customer Reviews'}
                </p>
                <h2 className="font-heading text-2xl sm:text-3xl font-extrabold text-[#10243A] mt-1">
                  {lang === 'hi'
                    ? 'हमारे ग्राहकों का अनुभव'
                    : 'What Car Owners Say About Us'}
                </h2>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {testimonials.map((t) => (
                  <article
                    key={t.id}
                    className="rounded-lg border border-slate-200 bg-white p-5 flex flex-col justify-between gap-3 shadow-sm"
                  >
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-0.5 text-[#EA580C]" aria-label={`${t.overallRating} out of 5 stars`}>
                          {[1, 2, 3, 4, 5].map((s) => (
                            <Star
                              key={s}
                              className={`w-4 h-4 ${s <= t.overallRating ? 'fill-[#EA580C]' : 'text-slate-200'}`}
                              aria-hidden="true"
                            />
                          ))}
                        </div>
                        <span className="text-[11px] font-bold text-[#10243A] tabular-nums">
                          {t.overallRating}/5
                        </span>
                      </div>
                      {t.comment && (
                        <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">
                          &ldquo;{t.comment}&rdquo;
                        </p>
                      )}
                    </div>
                    <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs">
                      <span className="font-bold text-[#10243A]">{t.customerDisplayName}</span>
                      <span className="text-slate-500">{t.carModel}</span>
                    </div>
                  </article>
                ))}
              </div>
            </div>
          )}

          {/* Verified Justdial Card */}
          <div className="rounded-lg border border-slate-200 bg-white p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-5 shadow-sm">
            <div className="space-y-2 max-w-2xl">
              <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#C2410C]">
                {copy.reviewsSection.eyebrow}
              </p>
              <h2 className="font-heading text-xl sm:text-2xl font-extrabold text-[#10243A]">
                {copy.reviewsSection.heading}
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                {copy.reviewsSection.description}
              </p>
              <ul className="pt-1 flex flex-col sm:flex-row gap-2.5 sm:gap-5 text-xs text-[#10243A] font-medium">
                <li className="inline-flex items-center gap-1.5">
                  <Check className="w-4 h-4 text-[#EA580C] shrink-0" aria-hidden="true" />
                  <span>{copy.reviewsSection.verifiedPoint1}</span>
                </li>
                <li className="inline-flex items-center gap-1.5">
                  <Check className="w-4 h-4 text-[#10243A] shrink-0" aria-hidden="true" />
                  <span>{copy.reviewsSection.verifiedPoint2}</span>
                </li>
              </ul>
            </div>
            <div className="shrink-0">
              <a
                href={WORKSHOP_CONFIG.justdialListing.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 rounded-md border border-[#10243A]/20 bg-[#F8FAFC] hover:bg-slate-100 text-[#10243A] text-xs sm:text-sm font-bold px-5 min-h-[46px] w-full sm:w-auto transition-colors"
              >
                <span>{copy.reviewsSection.ctaListing}</span>
                <ExternalLink className="w-3.5 h-3.5 text-[#EA580C]" aria-hidden="true" />
              </a>
            </div>
          </div>

          {/* Customer FAQ Accordion */}
          <div className="max-w-4xl mx-auto space-y-4">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#C2410C]">
                {copy.faqSection.eyebrow}
              </p>
              <h2 className="font-heading text-2xl sm:text-3xl font-extrabold text-[#10243A] mt-1">
                {copy.faqSection.heading}
              </h2>
            </div>

            <div className="rounded-lg border border-slate-200 bg-white divide-y divide-slate-200 px-5 sm:px-6">
              {CUSTOMER_FAQS.map((faq, idx) => (
                <details key={idx} name="srm-home-faq" className="srm-faq group py-3.5">
                  <summary className="flex items-center justify-between gap-4 cursor-pointer text-xs sm:text-sm font-bold text-[#10243A] py-1">
                    <span>{lang === 'hi' ? faq.qHi : faq.qEn}</span>
                    <ChevronDown
                      className="srm-faq-chevron w-4 h-4 text-[#EA580C] shrink-0 transition-transform duration-150"
                      aria-hidden="true"
                    />
                  </summary>
                  <p className="text-xs sm:text-sm text-slate-600 leading-relaxed pt-2 pr-6">
                    {lang === 'hi' ? faq.aHi : faq.aEn}
                  </p>
                </details>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ── 8. WORKSHOP LOCATION & CONTACT (Crisp White Band) ─────── */}
      <section className="py-10 sm:py-14 bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 srm-scroll-reveal">
          <div className="rounded-lg border border-slate-200 bg-[#F8FAFC] p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center shadow-sm">
            <div className="lg:col-span-8 space-y-4">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#C2410C]">
                  {copy.locationSection.eyebrow}
                </p>
                <h2 className="font-heading text-xl sm:text-2xl font-extrabold text-[#10243A] mt-1">
                  {copy.locationSection.heading}
                </h2>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs sm:text-[13px]">
                <div className="flex items-start gap-2.5">
                  <MapPin className="w-4 h-4 text-[#EA580C] shrink-0 mt-0.5" aria-hidden="true" />
                  <div>
                    <span className="font-bold text-[#10243A] block">
                      {copy.locationSection.addressLabel}
                    </span>
                    <span className="text-slate-600 leading-relaxed block mt-0.5">
                      {WORKSHOP_CONFIG.address}
                    </span>
                  </div>
                </div>

                <div className="flex items-start gap-2.5">
                  <Clock className="w-4 h-4 text-[#10243A] shrink-0 mt-0.5" aria-hidden="true" />
                  <div>
                    <span className="font-bold text-[#10243A] block">
                      {copy.locationSection.hoursLabel}
                    </span>
                    <span className="text-[#10243A] font-medium block mt-0.5">
                      {lang === 'hi'
                        ? WORKSHOP_CONFIG.operatingHours.weekdaysHi
                        : WORKSHOP_CONFIG.operatingHours.weekdays}
                    </span>
                    <span className="text-slate-600 block">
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
                className="inline-flex items-center justify-center gap-2 rounded-md bg-[#10243A] hover:bg-[#193656] text-white text-xs sm:text-sm font-bold px-4 min-h-[44px] transition-colors"
              >
                <Navigation className="w-4 h-4 text-[#FB923C]" aria-hidden="true" />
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
                className="inline-flex items-center justify-center rounded-md border border-slate-200 bg-white hover:bg-slate-100 text-[#10243A] text-xs sm:text-sm font-bold px-4 min-h-[44px] transition-colors"
              >
                {copy.nav.contact}
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* ── 9. FINAL BOOKING CALL TO ACTION (Deep Navy Band) ────── */}
      <section className="py-12 sm:py-14 bg-[#10243A] text-white border-t border-[#1E3A5F]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="space-y-1.5 max-w-xl">
            <h2 className="font-heading text-2xl sm:text-3xl font-extrabold text-white">
              {copy.finalCta.heading}
            </h2>
            <p className="text-xs sm:text-sm text-slate-300">{copy.finalCta.subheading}</p>
          </div>
          <div className="flex flex-col sm:flex-row gap-3 shrink-0 w-full md:w-auto">
            <Link
              href="/book"
              prefetch={true}
              className="inline-flex items-center justify-center gap-2 rounded-md bg-[#EA580C] hover:bg-[#C2410C] text-white text-sm font-semibold px-6 min-h-[48px] flex-1 md:flex-none transition-colors"
            >
              <span>{copy.finalCta.bookBtn}</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Link>
            <Link
              href="/track"
              prefetch={true}
              className="inline-flex items-center justify-center gap-2 rounded-md border border-white/30 bg-[#163150] hover:bg-[#1E3F63] text-white text-sm font-semibold px-5 min-h-[48px] flex-1 md:flex-none whitespace-nowrap transition-colors"
            >
              {copy.finalCta.trackBtn}
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
