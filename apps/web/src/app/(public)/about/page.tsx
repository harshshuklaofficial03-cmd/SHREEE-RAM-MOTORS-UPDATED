import type { Metadata } from 'next';
import { AboutClient } from '@/components/public/about-client';

export const metadata: Metadata = {
  title: 'About Shree Ram Motors — Shantipuram, Prayagraj Car Workshop',
  description:
    'Learn how Shree Ram Motors serves multi-brand car owners in Shantipuram, Phaphamau, Prayagraj with OBD diagnostics, pre-approved estimates & digital job cards.',
  alternates: { canonical: '/about' },
};

export default function AboutPage() {
  return <AboutClient />;
}
