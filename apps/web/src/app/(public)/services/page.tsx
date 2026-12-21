import type { Metadata } from 'next';
import { ServicesClient } from '@/components/public/services-client';

export const metadata: Metadata = {
  title: 'Car Services, AC Repair, Brakes & Diagnostics in Prayagraj',
  description:
    'Explore periodic car servicing, oil & filter replacement, OBD engine diagnostics, brake service, car AC repair, battery & suspension care at Shree Ram Motors, Shantipuram.',
  alternates: { canonical: '/services' },
};

export default function ServicesPage() {
  return <ServicesClient />;
}
