import type { Metadata } from 'next';
import { GalleryClient } from '@/components/public/gallery-client';

export const metadata: Metadata = {
  title: 'Service Bays & Diagnostic Equipment Gallery',
  description:
    'Browse automotive service bay workflows, diagnostic equipment, brake servicing, AC care, and wheel inspection references at Shree Ram Motors, Prayagraj.',
  alternates: { canonical: '/gallery' },
};

export default function GalleryPage() {
  return <GalleryClient />;
}
