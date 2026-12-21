import type { RepairEstimate } from '@/lib/domain-types';
import { SrmLogoHorizontal, SrmShieldWatermark } from '@/components/brand/srm-brand';
import { formatPaise } from '@/lib/utils';

export function RepairEstimateSummary({ estimate }: { estimate: RepairEstimate }) {
  return <div className="relative space-y-3 overflow-hidden">
    <div className="pointer-events-none absolute inset-0 flex items-center justify-center opacity-[0.06]">
      <SrmShieldWatermark className="h-44 w-36 grayscale" />
    </div>
    <SrmLogoHorizontal className="grayscale" />
    <p>{estimate.estimateNumber} · Revision {estimate.revision} · <strong>{estimate.status}</strong></p>
    <ul className="divide-y rounded border">
      {estimate.items.map((item, index) => (
        <li key={index} className="flex justify-between gap-3 px-3 py-2">
          <span>{item.description} · {item.customerSupplied ? 'Customer supplied' :
            item.isLabor ? 'Labour' : 'Part'} · {item.hours ? item.hours + ' h' : 'Qty ' + item.quantity}</span>
          <span>{formatPaise(item.unitPricePaise * item.quantity)}</span>
        </li>
      ))}
    </ul>
    <dl className="space-y-1">
      <div className="flex justify-between"><dt>Subtotal</dt><dd>{formatPaise(estimate.subtotalPaise)}</dd></div>
      <div className="flex justify-between"><dt>Discount</dt><dd>−{formatPaise(estimate.discountPaise)}</dd></div>
      <div className="flex justify-between"><dt>GST ({estimate.gstRatePercent}%)</dt><dd>{formatPaise(estimate.taxAmountPaise)}</dd></div>
      <div className="flex justify-between border-t pt-2 font-semibold"><dt>Estimate total</dt><dd>{formatPaise(estimate.totalAmountPaise)}</dd></div>
    </dl>
  </div>;
}
