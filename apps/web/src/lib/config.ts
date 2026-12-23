// ──────────────────────────────────────────────
// Workshop Configuration & Verified Business Details
// Location: Shantipuram, Phaphamau, Prayagraj, Uttar Pradesh
// ──────────────────────────────────────────────

import { SRM_BRAND } from '@/lib/brand';

const rawEnvPhone = (process.env.NEXT_PUBLIC_WORKSHOP_PHONE || '').trim();
const isDummyPhone =
  !rawEnvPhone ||
  rawEnvPhone.startsWith('[') ||
  /9876543210$/.test(rawEnvPhone.replace(/\D/g, ''));

const rawEnvWhatsapp = (process.env.NEXT_PUBLIC_WORKSHOP_WHATSAPP || '').trim();
const isDummyWhatsapp =
  !rawEnvWhatsapp ||
  rawEnvWhatsapp.startsWith('[') ||
  /9876543210$/.test(rawEnvWhatsapp.replace(/\D/g, ''));

const rawEnvGstin = (process.env.NEXT_PUBLIC_WORKSHOP_GSTIN || '').trim();
const isDummyGstin = !rawEnvGstin || rawEnvGstin.startsWith('[');

export const WORKSHOP_CONFIG = {
  name: 'Shree Ram Motors',
  legalName: 'Shree Ram Motors',
  tagline: 'Multi-Brand Automotive Care, Diagnostics & Precision Repair',
  description:
    'Multi-brand automotive repair and periodic servicing workshop in Shantipuram, Phaphamau, Prayagraj. Computerized diagnostics, brake and suspension care, battery service, and transparent digital job cards.',

  address:
    process.env.NEXT_PUBLIC_WORKSHOP_ADDRESS ||
    '24, Phaphamau, Prayagraj Pratapgarh Road, Shantipuram, Prayagraj, Uttar Pradesh - 211013',
  addressShort: 'Shantipuram, Phaphamau, Prayagraj - 211013',
  addressDetails: {
    premise: '24, Phaphamau, Prayagraj Pratapgarh Road',
    area: 'Shantipuram, Phaphamau',
    city: 'Prayagraj',
    state: 'Uttar Pradesh',
    postalCode: '211013',
    country: 'India',
    landmark: 'Prayagraj – Pratapgarh Road',
  },

  geo: {
    latitude: 25.528388,
    longitude: 81.8489779,
    mapsDirectionsUrl:
      'https://www.google.com/maps/dir/?api=1&destination=25.528388,81.8489779',
    mapsLocationUrl: 'https://maps.google.com/?q=25.528388,81.8489779',
  },

  operatingHours: {
    weekdays: 'Mon – Thu, Sat – Sun: 10:00 AM – 06:30 PM',
    weekdaysHi: 'सोम–गुरु, शनि–रवि: सुबह 10:00 – शाम 06:30',
    sunday: 'Sunday: 10:00 AM – 06:30 PM',
    friday: 'Friday: Closed (Prior Appointment Only)',
    fridayHi: 'शुक्रवार: बंद (केवल पूर्व अपॉइंटमेंट पर)',
    timingBadge: '10:00 AM – 06:30 PM',
  },

  hasVerifiedPhone: true,
  phone: isDummyPhone ? SRM_BRAND.managerPhoneDisplay : rawEnvPhone,
  displayPhone: isDummyPhone ? SRM_BRAND.managerPhoneDisplay : rawEnvPhone,

  hasVerifiedWhatsapp: true,
  whatsappNumber: isDummyWhatsapp ? `91${SRM_BRAND.managerPhone}` : rawEnvWhatsapp.replace(/\D/g, ''),
  whatsappDisplay: isDummyWhatsapp ? SRM_BRAND.managerPhoneDisplay : rawEnvWhatsapp,

  email: process.env.NEXT_PUBLIC_WORKSHOP_EMAIL || 'contact@shreerammotors.in',

  hasVerifiedGstin: !isDummyGstin,
  gstin: isDummyGstin ? '' : rawEnvGstin,

  justdialListing: {
    verified: true,
    listingId: '0532PX532-X532-230504025429-D2B3',
    url: 'https://www.justdial.com/Allahabad/Shree-Ram-Motors-Shantipuram/0532PX532-X532-230504025429-D2B3_BZDET',
  },

} as const;

export function getWhatsAppEnquiryUrl(lang: 'en' | 'hi' = 'en'): string {
  if (!WORKSHOP_CONFIG.hasVerifiedWhatsapp || !WORKSHOP_CONFIG.whatsappNumber) {
    return '/contact#workshop-desk';
  }
  const msg =
    lang === 'hi'
      ? 'नमस्ते, मुझे अपनी गाड़ी की सर्विस के बारे में जानकारी चाहिए।'
      : 'Hello Shree Ram Motors, I would like to enquire about servicing my car.';
  return `https://wa.me/${WORKSHOP_CONFIG.whatsappNumber}?text=${encodeURIComponent(msg)}`;
}
