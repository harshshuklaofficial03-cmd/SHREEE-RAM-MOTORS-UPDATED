import * as React from 'react';
import { cookies } from 'next/headers';
import { PublicHeader } from '@/components/layout/public-header';
import { PublicFooter } from '@/components/layout/public-footer';
import { PublicMobileBar } from '@/components/layout/public-mobile-bar';
import { LanguageProvider } from '@/components/public/language-context';
import { WORKSHOP_CONFIG } from '@/lib/config';
import type { PublicLang } from '@/lib/i18n/public-translations';

export default async function PublicLayout({ children }: { children: React.ReactNode }) {
  const langCookie = (await cookies()).get('srm_lang')?.value;
  const initialLang: PublicLang = langCookie === 'hi' ? 'hi' : 'en';

  const autoRepairJsonLd: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'AutoRepair',
    name: WORKSHOP_CONFIG.legalName,
    description: WORKSHOP_CONFIG.description,
    url: process.env.NEXT_PUBLIC_SITE_URL || 'https://shreerammotors.in',
    address: {
      '@type': 'PostalAddress',
      streetAddress: WORKSHOP_CONFIG.addressDetails.premise,
      addressLocality: `${WORKSHOP_CONFIG.addressDetails.area}, ${WORKSHOP_CONFIG.addressDetails.city}`,
      addressRegion: 'UP',
      postalCode: WORKSHOP_CONFIG.addressDetails.postalCode,
      addressCountry: 'IN',
    },
    geo: {
      '@type': 'GeoCoordinates',
      latitude: WORKSHOP_CONFIG.geo.latitude,
      longitude: WORKSHOP_CONFIG.geo.longitude,
    },
    hasMap: WORKSHOP_CONFIG.geo.mapsLocationUrl,
    openingHoursSpecification: [
      {
        '@type': 'OpeningHoursSpecification',
        dayOfWeek: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Saturday', 'Sunday'],
        opens: '10:00',
        closes: '18:30',
      },
    ],
    email: WORKSHOP_CONFIG.email,
    sameAs: [WORKSHOP_CONFIG.justdialListing.url],
  };

  if (WORKSHOP_CONFIG.hasVerifiedPhone && WORKSHOP_CONFIG.phone) {
    autoRepairJsonLd.telephone = WORKSHOP_CONFIG.phone;
  }

  return (
    <LanguageProvider initialLang={initialLang}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(autoRepairJsonLd) }}
      />
      <div className="min-h-screen flex flex-col bg-[#F5F6F8] text-[#1F2937]">
        <a href="#main-content" className="skip-link">
          Skip to main content
        </a>
        <PublicHeader />
        <main id="main-content" className="flex-1">
          {children}
        </main>
        <PublicFooter />
        <PublicMobileBar />
      </div>
    </LanguageProvider>
  );
}
