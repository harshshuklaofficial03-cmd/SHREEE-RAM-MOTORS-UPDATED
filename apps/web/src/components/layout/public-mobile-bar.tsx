'use client';

import * as React from 'react';
import Link from 'next/link';
import { Phone, MessageCircle, CalendarCheck2 } from 'lucide-react';
import { getWhatsAppEnquiryUrl, WORKSHOP_CONFIG } from '@/lib/config';
import { useLanguage } from '@/components/public/language-context';

export function PublicMobileBar() {
  const { lang, copy } = useLanguage();
  const whatsappUrl = getWhatsAppEnquiryUrl(lang);
  const isExternalWhatsapp = WORKSHOP_CONFIG.hasVerifiedWhatsapp;

  return (
    <div
      role="region"
      aria-label="Quick contact and service booking"
      className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-white border-t border-[#E2E8F0] shadow-[0_-2px_10px_rgba(16,36,58,0.08)]"
      style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
    >
      <div className="grid grid-cols-3 divide-x divide-[#E2E8F0]">
        {/* Call Action */}
        {WORKSHOP_CONFIG.hasVerifiedPhone ? (
          <a
            href={`tel:${WORKSHOP_CONFIG.phone.replace(/\s+/g, '')}`}
            className="flex flex-col items-center justify-center gap-0.5 min-h-[54px] px-2 text-[#10243A] hover:bg-[#F5F6F8] text-xs font-semibold transition-colors"
          >
            <Phone className="w-4 h-4 text-[#10243A]" aria-hidden="true" />
            <span>{copy.mobileBar.call}</span>
          </a>
        ) : (
          <Link
            href="/contact#workshop-desk"
            className="flex flex-col items-center justify-center gap-0.5 min-h-[54px] px-2 text-[#10243A] hover:bg-[#F5F6F8] text-xs font-semibold transition-colors"
          >
            <Phone className="w-4 h-4 text-[#10243A]" aria-hidden="true" />
            <span>{copy.mobileBar.call}</span>
          </Link>
        )}

        {/* WhatsApp Action (Green exclusively for WhatsApp branding) */}
        {isExternalWhatsapp ? (
          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex flex-col items-center justify-center gap-0.5 min-h-[54px] px-2 text-[#15803D] bg-emerald-50/50 hover:bg-emerald-50 text-xs font-semibold transition-colors"
          >
            <MessageCircle className="w-4 h-4 text-[#15803D]" aria-hidden="true" />
            <span>{copy.mobileBar.whatsapp}</span>
          </a>
        ) : (
          <Link
            href={whatsappUrl}
            className="flex flex-col items-center justify-center gap-0.5 min-h-[54px] px-2 text-[#15803D] bg-emerald-50/50 hover:bg-emerald-50 text-xs font-semibold transition-colors"
          >
            <MessageCircle className="w-4 h-4 text-[#15803D]" aria-hidden="true" />
            <span>{copy.mobileBar.whatsapp}</span>
          </Link>
        )}

        {/* Book Service Primary Orange CTA */}
        <Link
          href="/book"
          className="flex flex-col items-center justify-center gap-0.5 min-h-[54px] px-2 bg-[#EA580C] hover:bg-[#C2410C] text-white text-xs font-bold transition-colors"
        >
          <CalendarCheck2 className="w-4 h-4 text-white" aria-hidden="true" />
          <span className="truncate max-w-full">{copy.mobileBar.book}</span>
        </Link>
      </div>
    </div>
  );
}
