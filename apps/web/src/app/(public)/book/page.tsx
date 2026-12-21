import type { Metadata } from 'next';
import { BookClient } from '@/components/public/book-client';

export const metadata: Metadata = {
  title: 'Book a Car Service Slot in Prayagraj',
  description:
    'Schedule periodic car maintenance, engine diagnostic scan, AC repair, or mechanical check at Shree Ram Motors, Shantipuram, Prayagraj with zero booking advance.',
  alternates: { canonical: '/book' },
};

export default function BookServicePage() {
  return <BookClient />;
}
