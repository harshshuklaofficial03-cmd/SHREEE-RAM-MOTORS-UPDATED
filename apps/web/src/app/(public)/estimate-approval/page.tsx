import type { Metadata } from 'next';
import { EstimateApprovalClient } from '@/components/public/estimate-approval-client';

export const metadata: Metadata = {
  title: 'Review repair estimate',
  robots: { index: false, follow: false },
  referrer: 'no-referrer',
};

export default function EstimateApprovalPage() {
  return <EstimateApprovalClient />;
}
