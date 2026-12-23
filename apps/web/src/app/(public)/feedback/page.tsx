import type { Metadata } from 'next';
import { FeedbackClient } from '@/components/public/feedback-client';

export const metadata: Metadata = {
  title: 'Share Your Service Feedback | Shree Ram Motors',
  robots: { index: false, follow: false },
  referrer: 'no-referrer',
};

export default function FeedbackPage() {
  return <FeedbackClient />;
}
