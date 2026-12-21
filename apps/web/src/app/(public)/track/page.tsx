import type { Metadata } from 'next';
import { TrackClient } from '@/components/public/track-client';

export const metadata: Metadata = {
  title: 'Track Your Car Service Status Online',
  description:
    'Check live vehicle servicing stage progress and review repair estimates at Shree Ram Motors, Prayagraj using your Booking Code / Job Card Number and registered mobile digits.',
  alternates: { canonical: '/track' },
};

export default function TrackServicePage() {
  return <TrackClient />;
}
