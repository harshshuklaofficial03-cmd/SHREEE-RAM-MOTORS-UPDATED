'use client';

import * as React from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight, Check, Clock, MapPin, Navigation } from 'lucide-react';
import { WORKSHOP_CONFIG } from '@/lib/config';
import { VERIFIED_BRANDS_LIST } from '@/lib/i18n/public-translations';
import { useLanguage } from '@/components/public/language-context';
import { Button } from '@/components/ui/button';

export function AboutClient() {
  const { lang, copy } = useLanguage();

  const standards =
    lang === 'hi'
      ? [
          {
            code: '01',
            title: 'हाइड्रोलिक लिफ्टिंग बे',
            detail:
              'हैचबैक, सेडान और SUV गाड़ियों के निचले हिस्से, सस्पेंशन और ब्रेक पाइप लाइन की सही जांच के लिए व्यवस्थित बे।',
          },
          {
            code: '02',
            title: 'कंप्यूटराइज्ड OBD-II स्कैनिंग',
            detail:
              'इंजन लाइट, सेंसर, फ्यूल इंजेक्शन और ABS से जुड़े फॉल्ट कोड बिना अंदाज़े के स्कैनर द्वारा जांचे जाते हैं।',
          },
          {
            code: '03',
            title: 'भरोसेमंद पार्ट्स और इंजन ऑयल',
            detail:
              'गाड़ी के मॉडल और कंपनी के मानक के अनुसार सही इंजन ऑयल ग्रेड, फिल्टर और भरोसेमंद स्पेयर पार्ट्स लगाए जाते हैं।',
          },
          {
            code: '04',
            title: 'डिजिटल जॉब कार्ड और स्पष्ट बिलिंग',
            detail:
              'हर गाड़ी की एंट्री किलोमीटर, समस्या और अनुमानित खर्च डिजिटल जॉब कार्ड में दर्ज होता है ताकि आपको पूरी पारदर्शिता मिले।',
          },
        ]
      : [
          {
            code: '01',
            title: 'Hydraulic Vehicle Bays',
            detail:
              'Structured lifting bays for safe underbody chassis inspection, exhaust checks, brake lines, and suspension mounts.',
          },
          {
            code: '02',
            title: 'Computerized OBD-II Scanning',
            detail:
              'Diagnostic fault reading across engine ECUs, ABS controllers, and sensors to avoid guesswork repairs.',
          },
          {
            code: '03',
            title: 'Correct-Grade Parts & Oils',
            detail:
              'Genuine-grade OEM and OES spare components matched carefully to each passenger vehicle’s specification.',
          },
          {
            code: '04',
            title: 'Transparent Digital Job Cards',
            detail:
              'Intake odometer, inspection findings, customer estimate approvals, and itemized billing recorded systematically.',
          },
        ];

  return (
    <div className="flex flex-col bilingual-copy">
      {/* Compact Header */}
      <section className="bg-[#10243A] text-white border-b border-[#1E3A5F] py-6 sm:py-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-1.5">
          <p className="text-[11px] font-bold uppercase tracking-widest text-[#FB923C]">
            {copy.introSection.eyebrow}
          </p>
          <h1 className="font-heading text-2xl sm:text-4xl font-extrabold text-white max-w-2xl">
            {lang === 'hi'
              ? 'प्रयागराज में भरोसेमंद और स्पष्ट कार केयर'
              : 'Honest, structured car care in Prayagraj.'}
          </h1>
          <p className="text-sm text-[#CBD5E1] max-w-2xl leading-relaxed">
            {lang === 'hi'
              ? 'शांतिपुरम, फाफामऊ और आसपास के कार मालिकों के लिए साफ जांच रिपोर्ट, पहले से मंजूर एस्टीमेट और सही काम।'
              : 'Serving families and commuters across Shantipuram, Phaphamau, and Prayagraj with clear estimates and dependable mechanical servicing.'}
          </p>
        </div>
      </section>

      {/* Story + Commitments */}
      <section className="py-12 bg-white border-b border-[#E2E8F0]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-10">
          <div className="lg:col-span-7 space-y-4">
            <h2 className="font-heading text-2xl font-extrabold text-[#10243A]">
              {copy.introSection.heading}
            </h2>
            <p className="text-sm text-[#475569] leading-relaxed">{copy.introSection.p1}</p>
            <p className="text-sm text-[#475569] leading-relaxed">{copy.introSection.p2}</p>

            <div className="pt-2 space-y-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#64748B]">
                {copy.brandsSection.heading}
              </h3>
              <p className="text-xs text-[#1F2937] font-semibold">
                {VERIFIED_BRANDS_LIST.join(' · ')}
              </p>
              <p className="text-[11px] text-[#64748B]">{copy.brandsSection.note}</p>
            </div>
          </div>

          <div className="lg:col-span-5 rounded-lg border border-[#E2E8F0] bg-[#F5F6F8] p-6 space-y-4">
            <h3 className="font-heading text-base font-bold text-[#10243A]">
              {lang === 'hi' ? 'हमारे काम करने का तरीका' : 'How We Work With Customers'}
            </h3>
            <ul className="space-y-3 text-xs text-[#475569]">
              {copy.trust.items.map((item) => (
                <li key={item.title} className="pb-3 last:pb-0 border-b last:border-b-0 border-[#E2E8F0]">
                  <div className="flex items-start gap-2 font-bold text-[#10243A]">
                    <Check className="w-4 h-4 text-[#EA580C] shrink-0 mt-0.5" aria-hidden="true" />
                    <span>{item.title}</span>
                  </div>
                  <p className="mt-1 pl-6 leading-relaxed">{item.desc}</p>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* Standards Grid */}
      <section className="py-12 bg-[#F5F6F8] border-b border-[#E2E8F0]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
          <h2 className="font-heading text-2xl font-extrabold text-[#10243A]">
            {lang === 'hi' ? 'वर्कशॉप उपकरण और कार्यप्रणाली' : 'Workshop Standards & Facility'}
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {standards.map((s) => (
              <div
                key={s.code}
                className="rounded-lg border border-[#E2E8F0] bg-white p-5 flex items-start gap-4"
              >
                <span className="font-mono text-xs font-bold text-[#EA580C] bg-orange-50 border border-orange-200 px-2 py-1 rounded shrink-0">
                  {s.code}
                </span>
                <div className="space-y-1">
                  <h3 className="font-heading text-base font-bold text-[#10243A]">{s.title}</h3>
                  <p className="text-xs text-[#64748B] leading-relaxed">{s.detail}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Authentic Facility Showcase */}
      <section className="py-12 bg-white border-b border-[#E2E8F0]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-widest text-[#EA580C]">
                {lang === 'hi' ? 'वास्तविक वर्कशॉप झलक' : 'Inside Our Prayagraj Facility'}
              </p>
              <h2 className="font-heading text-2xl font-extrabold text-[#10243A] mt-1">
                {lang === 'hi' ? 'हमारा वर्कशॉप परिसर और सुविधाएं' : 'Our Workshop Bays & Customer Compound'}
              </h2>
            </div>
            <Link
              href="/gallery"
              className="inline-flex items-center gap-1.5 text-xs font-bold text-[#10243A] hover:text-[#EA580C] transition-colors"
            >
              <span>{lang === 'hi' ? 'पूरी गैलरी देखें' : 'View Full Gallery'}</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              {
                src: '/images/workshop/workshop-entrance.webp',
                title: lang === 'hi' ? 'मुख्य प्रवेश द्वार' : 'Main Entrance Gate',
                desc:
                  lang === 'hi'
                    ? 'बी.बी.एस. इंजीनियरिंग कॉलेज रोड पर आसान प्रवेश'
                    : 'Direct access on B.B.S. Engineering College Road',
              },
              {
                src: '/images/workshop/hydraulic-lift-bay.webp',
                title: lang === 'hi' ? 'हाइड्रोलिक लिफ्ट बे' : '2-Post Hydraulic Lift Bays',
                desc:
                  lang === 'hi'
                    ? 'अंडरबॉडी और सस्पेंशन जांच के लिए कवर्ड शेड'
                    : 'Covered bays for underbody and suspension care',
              },
              {
                src: '/images/workshop/customer-lounge-store.webp',
                title: lang === 'hi' ? 'कस्टमर लाउंज व स्टोर' : 'Customer Lounge & Store',
                desc:
                  lang === 'hi'
                    ? 'एस्टीमेट चर्चा, बैठने की व्यवस्था और पार्ट्स स्टोर'
                    : 'Consultation desk, seating, and in-house parts store',
              },
              {
                src: '/images/workshop/workshop-driveway.webp',
                title: lang === 'hi' ? 'सुरक्षित पार्किंग परिसर' : 'Guarded Compound & Yard',
                desc:
                  lang === 'hi'
                    ? 'गार्ड रूम सुरक्षा और चौड़ा पक्का ड्राइववे'
                    : 'Spacious walled compound with dedicated parking',
              },
            ].map((photo) => (
              <Link
                key={photo.src}
                href="/gallery"
                className="group rounded-lg border border-[#E2E8F0] bg-[#F5F6F8] overflow-hidden hover:border-[#EA580C]/60 transition-colors"
              >
                <div className="relative aspect-[16/10] w-full bg-[#10243A] overflow-hidden">
                  <Image
                    src={photo.src}
                    data-srm-photo={photo.src.split('/').pop()?.split('.')[0]}
                    alt={photo.title}
                    fill
                    loading="lazy"
                    sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
                    className="object-cover group-hover:scale-[1.03] transition-transform duration-200"
                  />
                </div>
                <div className="p-3.5 space-y-1">
                  <h3 className="font-heading text-sm font-bold text-[#10243A] group-hover:text-[#EA580C] transition-colors">
                    {photo.title}
                  </h3>
                  <p className="text-[11px] text-[#64748B] leading-relaxed">{photo.desc}</p>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Location Block */}
      <section className="py-12 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="rounded-lg border border-[#E2E8F0] bg-[#F5F6F8] p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
            <div className="lg:col-span-8 space-y-4">
              <h2 className="font-heading text-xl font-extrabold text-[#10243A]">
                {copy.locationSection.heading}
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div className="flex items-start gap-2.5">
                  <MapPin className="w-4 h-4 text-[#EA580C] shrink-0 mt-0.5" aria-hidden="true" />
                  <div>
                    <span className="font-bold text-[#10243A] block">
                      {copy.locationSection.addressLabel}
                    </span>
                    <span className="text-[#475569] leading-relaxed">{WORKSHOP_CONFIG.address}</span>
                  </div>
                </div>
                <div className="flex items-start gap-2.5">
                  <Clock className="w-4 h-4 text-[#EA580C] shrink-0 mt-0.5" aria-hidden="true" />
                  <div>
                    <span className="font-bold text-[#10243A] block">
                      {copy.locationSection.hoursLabel}
                    </span>
                    <span className="text-[#1F2937] block">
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
            <div className="lg:col-span-4 flex flex-col gap-2.5">
              <Button href="/book" variant="accent" size="md" className="min-h-[44px]">
                {copy.nav.book}
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Button>
              <a
                href={WORKSHOP_CONFIG.geo.mapsDirectionsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 rounded-md border border-[#CBD5E1] bg-white hover:bg-[#F5F6F8] text-[#10243A] text-xs font-bold px-4 min-h-[44px] transition-colors"
              >
                <Navigation className="w-3.5 h-3.5 text-[#EA580C]" aria-hidden="true" />
                <span>{copy.locationSection.mapsBtn}</span>
              </a>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
