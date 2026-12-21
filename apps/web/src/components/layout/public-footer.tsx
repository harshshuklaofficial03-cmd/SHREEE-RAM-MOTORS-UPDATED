'use client';

import * as React from 'react';
import Link from 'next/link';
import { MapPin, Clock, Mail, Phone, ArrowUpRight } from 'lucide-react';
import { WORKSHOP_CONFIG } from '@/lib/config';
import { useLanguage } from '@/components/public/language-context';

export function PublicFooter() {
  const { lang, copy } = useLanguage();

  const weekdayHours =
    lang === 'hi'
      ? WORKSHOP_CONFIG.operatingHours.weekdaysHi
      : WORKSHOP_CONFIG.operatingHours.weekdays;
  const fridayHours =
    lang === 'hi'
      ? WORKSHOP_CONFIG.operatingHours.fridayHi
      : WORKSHOP_CONFIG.operatingHours.friday;

  return (
    <footer className="bg-[#10243A] text-[#CBD5E1] border-t border-[#1E3A5F]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-8 lg:gap-10">
          {/* Brand Summary */}
          <div className="lg:col-span-4 space-y-3 min-w-0">
            <div className="flex items-center gap-2.5">
              <span className="w-8 h-8 rounded bg-[#1B3554] text-white font-heading font-extrabold text-xs tracking-tight flex items-center justify-center border-b-2 border-[#EA580C]">
                SRM
              </span>
              <span className="font-heading text-base font-extrabold tracking-tight text-white">
                {copy.brandName}
              </span>
            </div>
            <p className="text-xs text-[#94A3B8] leading-relaxed max-w-sm bilingual-copy">
              {copy.footer.summary}
            </p>
            {WORKSHOP_CONFIG.hasVerifiedGstin && (
              <p className="text-[11px] font-mono text-[#94A3B8]">
                GSTIN: {WORKSHOP_CONFIG.gstin}
              </p>
            )}
          </div>

          {/* Navigation */}
          <div className="lg:col-span-2 min-w-0">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-white mb-3">
              {copy.footer.quickLinks}
            </h3>
            <ul className="space-y-2 text-xs">
              <li>
                <Link href="/" className="text-[#CBD5E1] hover:text-white transition-colors">
                  {copy.nav.home}
                </Link>
              </li>
              <li>
                <Link href="/services" className="text-[#CBD5E1] hover:text-white transition-colors">
                  {copy.nav.services}
                </Link>
              </li>
              <li>
                <Link href="/book" className="text-[#CBD5E1] hover:text-white transition-colors">
                  {copy.nav.book}
                </Link>
              </li>
              <li>
                <Link href="/track" className="text-[#CBD5E1] hover:text-white transition-colors">
                  {copy.nav.track}
                </Link>
              </li>
              <li>
                <Link href="/gallery" className="text-[#CBD5E1] hover:text-white transition-colors">
                  {copy.nav.gallery}
                </Link>
              </li>
              <li>
                <Link href="/about" className="text-[#CBD5E1] hover:text-white transition-colors">
                  {copy.nav.about}
                </Link>
              </li>
              <li>
                <Link href="/contact" className="text-[#CBD5E1] hover:text-white transition-colors">
                  {copy.nav.contact}
                </Link>
              </li>
            </ul>
          </div>

          {/* Location & Timings */}
          <div className="lg:col-span-3 space-y-3 min-w-0">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-white">
              {copy.footer.hoursHeading}
            </h3>
            <div className="flex items-start gap-2.5 text-xs">
              <MapPin className="w-4 h-4 text-[#EA580C] shrink-0 mt-0.5" aria-hidden="true" />
              <div className="space-y-1">
                <p className="text-[#E2E8F0] leading-relaxed">{WORKSHOP_CONFIG.address}</p>
                <a
                  href={WORKSHOP_CONFIG.geo.mapsDirectionsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[#FB923C] hover:text-white transition-colors font-medium"
                >
                  {copy.hero.ctaMaps}
                  <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                </a>
              </div>
            </div>
            <div className="flex items-start gap-2.5 text-xs">
              <Clock className="w-4 h-4 text-[#EA580C] shrink-0 mt-0.5" aria-hidden="true" />
              <div className="space-y-0.5">
                <p className="text-[#E2E8F0]">{weekdayHours}</p>
                <p className="text-[#94A3B8]">{fridayHours}</p>
              </div>
            </div>
          </div>

          {/* Direct Support */}
          <div className="lg:col-span-3 space-y-3 min-w-0">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-white">
              {copy.footer.connectHeading}
            </h3>
            <div className="space-y-2 text-xs">
              {WORKSHOP_CONFIG.hasVerifiedPhone && (
                <a
                  href={`tel:${WORKSHOP_CONFIG.phone.replace(/\s+/g, '')}`}
                  className="inline-flex items-center gap-1.5 font-semibold text-white hover:text-[#FB923C] transition-colors"
                >
                  <Phone className="w-3.5 h-3.5 text-[#EA580C] shrink-0" aria-hidden="true" />
                  <span>{WORKSHOP_CONFIG.phone}</span>
                </a>
              )}
              <a
                href={`mailto:${WORKSHOP_CONFIG.email}`}
                className="inline-flex items-center gap-1.5 text-[#CBD5E1] hover:text-white transition-colors [overflow-wrap:anywhere]"
              >
                <Mail className="w-3.5 h-3.5 text-[#EA580C] shrink-0" aria-hidden="true" />
                <span>{WORKSHOP_CONFIG.email}</span>
              </a>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Legal Bar with extra mobile safe clearance above sticky action bar */}
      <div className="border-t border-[#1E3A5F] bg-[#0B192B] pb-20 md:pb-4">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-4 flex flex-col sm:flex-row justify-between items-center gap-2 text-[11px] text-[#94A3B8]">
          <p>
            © {new Date().getFullYear()} {copy.brandName}. {copy.footer.rights}
          </p>
          <div className="flex items-center gap-4">
            <span>{copy.footer.localLine}</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
