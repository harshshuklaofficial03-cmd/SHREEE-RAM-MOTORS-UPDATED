import { z } from 'zod';

/**
 * Indian phone number: 10 digits, optionally prefixed with +91
 */
export const indianPhoneSchema = z
  .string()
  .trim()
  .regex(/^(\+91)?[6-9]\d{9}$/, 'Enter a valid Indian mobile number');

/**
 * Normalise phone to +91XXXXXXXXXX format
 */
export function normalizePhone(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  const last10 = digits.slice(-10);
  return `+91${last10}`;
}

/**
 * Indian vehicle registration: e.g. MH12AB1234
 */
export const vehicleRegistrationSchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(
    /^[A-Z]{2}\d{1,2}[A-Z]{0,3}\d{1,4}$/,
    'Enter a valid vehicle registration number (e.g. MH12AB1234)',
  );

/**
 * Positive integer (for quantities, stock counts)
 */
export const positiveIntSchema = z.number().int().nonnegative();

/**
 * Monetary amount in paise (positive integer)
 */
export const paiseAmountSchema = z.number().int().nonnegative();
