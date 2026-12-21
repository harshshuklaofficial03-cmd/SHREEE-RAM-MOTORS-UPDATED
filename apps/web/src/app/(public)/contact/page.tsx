import type { Metadata } from 'next';
import { ContactClient } from '@/components/public/contact-client';

export const metadata: Metadata = {
  title: 'Contact & Directions — Shantipuram, Phaphamau, Prayagraj',
  description:
    'Visit Shree Ram Motors on Prayagraj–Pratapgarh Road, Shantipuram, Phaphamau, Prayagraj (211013). Opening hours, Google Maps directions, and service enquiries.',
  alternates: { canonical: '/contact' },
};

export default function ContactPage() {
  return <ContactClient />;
}
