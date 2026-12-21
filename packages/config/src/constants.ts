// ──────────────────────────────────────────────
// Constants — Business configuration
// ──────────────────────────────────────────────

/** Application metadata */
export const APP_NAME = 'Shree Ram Motors';
export const APP_TAGLINE = 'Premium Automotive Care';
export const APP_VERSION = '0.1.0';

/** Pagination defaults */
export const DEFAULT_PAGE_SIZE = 20;
export const MAX_PAGE_SIZE = 100;

/** Business hours (24h format) */
export const BUSINESS_HOURS = {
  open: '09:00',
  close: '19:00',
  days: [1, 2, 3, 4, 5, 6] as readonly number[], // Mon-Sat (0 = Sunday)
} as const;

/** Time slots for booking (within 10:00 AM - 06:30 PM workshop hours) */
export const TIME_SLOTS = [
  '10:00 - 11:00',
  '11:00 - 12:00',
  '12:00 - 13:00',
  '14:00 - 15:00',
  '15:00 - 16:00',
  '16:00 - 17:00',
  '17:00 - 18:00',
] as const;

/** GST rate (percentage) */
export const GST_RATE = 18;

/** Currency */
export const CURRENCY = {
  code: 'INR',
  symbol: '₹',
  locale: 'en-IN',
} as const;

/**
 * Format paise amount to display string.
 * @example formatCurrency(150000) → "₹1,500.00"
 */
export function formatCurrency(paise: number): string {
  const rupees = paise / 100;
  return new Intl.NumberFormat(CURRENCY.locale, {
    style: 'currency',
    currency: CURRENCY.code,
    minimumFractionDigits: 2,
  }).format(rupees);
}

/** Low stock threshold (default) */
export const DEFAULT_LOW_STOCK_THRESHOLD = 5;
