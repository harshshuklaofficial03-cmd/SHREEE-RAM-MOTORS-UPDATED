import type { Metadata } from 'next';
import { HomeClient } from '@/components/public/home-client';

export const metadata: Metadata = {
  title: 'Car Service & Repair Workshop in Shantipuram, Prayagraj | Shree Ram Motors',
  description:
    'Book periodic car servicing, engine diagnostics, car AC repair, brake service, battery checks & track repair status online at Shree Ram Motors, Shantipuram, Prayagraj.',
  alternates: { canonical: '/' },
};

export default function HomePage() {
  return <HomeClient />;
}
