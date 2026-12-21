'use client';

import * as React from 'react';
import Image from 'next/image';
import { ArrowRight, Check, ChevronDown, MessageCircle } from 'lucide-react';
import {
  CUSTOMER_FAQS,
  WORKSHOP_SERVICE_CATALOG,
} from '@/lib/i18n/public-translations';
import { getWhatsAppEnquiryUrl, WORKSHOP_CONFIG } from '@/lib/config';
import { useLanguage } from '@/components/public/language-context';
import { Button } from '@/components/ui/button';

const CATEGORY_OPTIONS = [
  { id: 'all', en: 'All Services', hi: 'सभी सेवाएं' },
  { id: 'periodic', en: 'Periodic', hi: 'पीरियोडिक' },
  { id: 'oil', en: 'Oil & Filter', hi: 'ऑयल व फिल्टर' },
  { id: 'diagnostics', en: 'Diagnostics', hi: 'इंजन जांच' },
  { id: 'brakes', en: 'Brakes', hi: 'ब्रेक' },
  { id: 'ac', en: 'AC Care', hi: 'AC सर्विस' },
  { id: 'battery', en: 'Battery', hi: 'बैटरी' },
  { id: 'electrical', en: 'Electrical', hi: 'इलेक्ट्रिकल' },
  { id: 'suspension', en: 'Suspension', hi: 'सस्पेंशन' },
  { id: 'repairs', en: 'Mechanical', hi: 'मैकेनिकल' },
] as const;

export function ServicesClient() {
  const { lang } = useLanguage();
  const [selectedCategory, setSelectedCategory] = React.useState<string>('all');
  const whatsappUrl = getWhatsAppEnquiryUrl(lang);

  React.useEffect(() => {
    const syncHash = () => {
      if (typeof window !== 'undefined' && window.location.hash) {
        const clean = window.location.hash.replace('#', '');
        if (CATEGORY_OPTIONS.some((c) => c.id === clean)) {
          setSelectedCategory(clean);
        }
      }
    };
    syncHash();
    window.addEventListener('hashchange', syncHash);
    return () => window.removeEventListener('hashchange', syncHash);
  }, []);

  const filtered =
    selectedCategory === 'all'
      ? WORKSHOP_SERVICE_CATALOG
      : WORKSHOP_SERVICE_CATALOG.filter((item) => item.category === selectedCategory);

  return (
    <div className="flex flex-col bilingual-copy">
      {/* Compact Header */}
      <section className="bg-[#10243A] text-white border-b border-[#1E3A5F] py-6 sm:py-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-1.5">
          <p className="text-[11px] font-bold uppercase tracking-widest text-[#FB923C]">
            {lang === 'hi' ? 'शांतिपुरम, प्रयागराज · सेवा सूची' : 'Shantipuram, Prayagraj · Service Menu'}
          </p>
          <h1 className="font-heading text-2xl sm:text-4xl font-extrabold text-white max-w-3xl">
            {lang === 'hi'
              ? 'कार सर्विसिंग, जांच और रिपेयर सेवाएं'
              : 'Car Servicing, Diagnostics & Repair Services'}
          </h1>
          <p className="text-xs sm:text-sm text-[#CBD5E1] max-w-2xl leading-relaxed">
            {lang === 'hi'
              ? 'गाड़ी की जांच के बाद सही एस्टीमेट दिया जाता है। आपकी मंजूरी के बिना कोई अतिरिक्त काम नहीं।'
              : 'Every vehicle is inspected first so you receive an accurate estimate instead of misleading fixed starting rates.'}
          </p>
        </div>
      </section>

      {/* Filter & Dense Scannable Service Items */}
      <section className="py-6 sm:py-9 bg-[#F5F6F8] border-b border-[#E2E8F0]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-5">
          <div
            role="tablist"
            aria-label={lang === 'hi' ? 'सर्विस श्रेणी चुनें' : 'Filter services by category'}
            className="flex items-center gap-2 overflow-x-auto pb-1.5"
          >
            {CATEGORY_OPTIONS.map((cat) => {
              const active = selectedCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setSelectedCategory(cat.id)}
                  className={`px-3 min-h-[40px] rounded-md text-xs font-bold whitespace-nowrap border transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#10243A] text-white border-[#10243A]'
                      : 'bg-white text-[#475569] border-[#E2E8F0] hover:text-[#10243A]'
                  }`}
                >
                  {lang === 'hi' ? cat.hi : cat.en}
                </button>
              );
            })}
          </div>

          <div className="space-y-3 sm:space-y-4">
            {filtered.map((service, index) => {
              const loc = service[lang];
              return (
                <article
                  key={service.id}
                  id={service.category}
                  className="rounded-lg border border-[#E2E8F0] bg-white overflow-hidden scroll-mt-24 grid grid-cols-1 lg:grid-cols-12"
                >
                  {/* Thumbnail: Compact wide strip on mobile to save scroll height */}
                  <div className="relative aspect-[16/9] sm:aspect-[21/9] lg:aspect-auto lg:col-span-4 bg-[#10243A]">
                    <Image
                      src={service.imageUrl}
                      alt={loc.imageAlt}
                      fill
                      priority={index === 0}
                      loading={index === 0 ? undefined : 'lazy'}
                      sizes="(max-width: 1024px) 100vw, 33vw"
                      className="object-cover"
                    />
                  </div>

                  <div className="lg:col-span-8 p-4 sm:p-5 flex flex-col justify-between gap-3.5">
                    <div className="space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-[#EA580C]">
                          {loc.categoryLabel}
                        </span>
                        <span className="text-[11px] text-[#64748B]">{loc.interval}</span>
                      </div>

                      <div>
                        <h2 className="font-heading text-lg sm:text-xl font-bold text-[#10243A]">
                          {loc.name}
                        </h2>
                        <p className="text-xs text-[#475569] mt-1 leading-relaxed">
                          {loc.summary}
                        </p>
                      </div>

                      <ul className="grid grid-cols-1 sm:grid-cols-2 gap-x-5 gap-y-1.5 pt-2 border-t border-[#F1F5F9]">
                        {loc.included.map((item, idx) => (
                          <li
                            key={idx}
                            className="flex items-start gap-2 text-xs text-[#1F2937]"
                          >
                            <Check
                              className="w-3.5 h-3.5 text-[#EA580C] shrink-0 mt-0.5"
                              aria-hidden="true"
                            />
                            <span>{item}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#E2E8F0]">
                      <span className="text-xs font-bold text-[#10243A]">
                        {lang === 'hi'
                          ? 'जांच के बाद साफ एस्टीमेट'
                          : 'Estimate shared after physical inspection'}
                      </span>

                      <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
                        {WORKSHOP_CONFIG.hasVerifiedWhatsapp && (
                          <a
                            href={whatsappUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center justify-center gap-1.5 rounded-md border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-[#15803D] text-xs font-bold px-3 min-h-[42px] transition-colors flex-1 sm:flex-none"
                          >
                            <MessageCircle className="w-4 h-4" aria-hidden="true" />
                            <span>{lang === 'hi' ? 'व्हाट्सऐप' : 'WhatsApp'}</span>
                          </a>
                        )}
                        <Button
                          href={`/book?service=${encodeURIComponent(service.id)}`}
                          variant="accent"
                          size="sm"
                          className="min-h-[42px] flex-1 sm:flex-none justify-center"
                        >
                          {lang === 'hi' ? 'एस्टीमेट पूछें / बुक करें' : 'Request Estimate / Book'}
                          <ArrowRight className="w-4 h-4" aria-hidden="true" />
                        </Button>
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      {/* Bilingual FAQ Block */}
      <section className="py-9 sm:py-12 bg-white">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 space-y-4">
          <h2 className="font-heading text-xl sm:text-2xl font-extrabold text-[#10243A]">
            {lang === 'hi' ? 'सर्विस और खर्च से जुड़े सवाल' : 'Service & Estimate Questions'}
          </h2>
          <div className="divide-y divide-[#E2E8F0] border-y border-[#E2E8F0]">
            {CUSTOMER_FAQS.slice(0, 5).map((faq, idx) => (
              <details key={idx} name="srm-services-faq" className="srm-faq py-3">
                <summary className="flex items-center justify-between gap-4 cursor-pointer text-xs sm:text-sm font-bold text-[#10243A] py-1">
                  <span>{lang === 'hi' ? faq.qHi : faq.qEn}</span>
                  <ChevronDown
                    className="srm-faq-chevron w-4 h-4 text-[#64748B] shrink-0 transition-transform"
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
    </div>
  );
}
