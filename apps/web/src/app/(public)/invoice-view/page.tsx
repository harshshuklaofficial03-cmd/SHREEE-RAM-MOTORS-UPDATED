import type { Metadata } from 'next';
import { SharedInvoiceClient } from '@/components/public/shared-invoice-client';

export const metadata: Metadata = {
  title: 'View your invoice',
  robots: { index: false, follow: false },
  referrer: 'no-referrer',
};

export default function SharedInvoicePage() {
  return <SharedInvoiceClient />;
}
