export type InvoiceType = 'REGULAR' | 'INSURANCE';
export type GstPricingMode = 'INCLUSIVE' | 'EXCLUSIVE' | 'EXEMPT';

export interface GstSplit {
  cgstPaise: number;
  sgstPaise: number;
  igstPaise: number;
}

export interface GstCalculationResult extends GstSplit {
  mode: GstPricingMode;
  gstRatePercent: number;
  taxablePaise: number;
  gstPaise: number;
  totalPaise: number;
}

/**
 * Validate GST pricing mode before invoice finalization:
 * - EXEMPT requires a non-empty legal exemption reason.
 */
export function validateGstPricingInput(mode: GstPricingMode, exemptionReason?: string): string | null {
  if (mode === 'EXEMPT' && !(exemptionReason || '').trim()) {
    return 'A valid legal exemption reason is required for GST-exempt invoices.';
  }
  return null;
}

/**
 * Default GST pricing mode:
 * - Regular service invoices -> INCLUSIVE
 * - Insurance invoices -> EXCLUSIVE
 */
export function getDefaultGstPricingMode(invoiceType: InvoiceType = 'REGULAR'): GstPricingMode {
  return invoiceType === 'INSURANCE' ? 'EXCLUSIVE' : 'INCLUSIVE';
}

/**
 * Split total GST into CGST+SGST (intra-state) or IGST (inter-state), exact to the paisa.
 */
export function splitGstTax(gstPaise: number, isInterState = false): GstSplit {
  const safe = Math.max(0, Math.round(gstPaise));
  if (isInterState) {
    return { cgstPaise: 0, sgstPaise: 0, igstPaise: safe };
  }
  const cgstPaise = Math.floor(safe / 2);
  const sgstPaise = safe - cgstPaise;
  return { cgstPaise, sgstPaise, igstPaise: 0 };
}

/**
 * Calculate taxable value, GST, CGST/SGST/IGST, and final total for a line or invoice amount.
 */
export function calculateGstBreakdown(params: {
  amountPaise: number;
  gstRatePercent: number;
  mode: GstPricingMode;
  isInterState?: boolean;
}): GstCalculationResult {
  const amount = Math.max(0, Math.round(params.amountPaise));
  const rate = Math.max(0, params.gstRatePercent);

  if (params.mode === 'EXEMPT' || rate === 0) {
    return {
      mode: params.mode,
      gstRatePercent: params.mode === 'EXEMPT' ? 0 : rate,
      taxablePaise: amount,
      gstPaise: 0,
      cgstPaise: 0,
      sgstPaise: 0,
      igstPaise: 0,
      totalPaise: amount,
    };
  }

  let taxablePaise: number;
  let gstPaise: number;
  let totalPaise: number;

  if (params.mode === 'INCLUSIVE') {
    totalPaise = amount;
    taxablePaise = Math.round(amount / (1 + rate / 100));
    gstPaise = totalPaise - taxablePaise;
  } else {
    taxablePaise = amount;
    gstPaise = Math.round((taxablePaise * rate) / 100);
    totalPaise = taxablePaise + gstPaise;
  }

  const split = splitGstTax(gstPaise, Boolean(params.isInterState));
  return {
    mode: params.mode,
    gstRatePercent: rate,
    taxablePaise,
    gstPaise,
    ...split,
    totalPaise,
  };
}
