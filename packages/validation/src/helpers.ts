import { z } from 'zod';
import {
  validateIndianMobile,
  validateVehicleRegistration,
} from './form-validators';

/**
 * Indian phone number: 10 digits, optionally prefixed with +91, 91, or 0
 */
export const indianPhoneSchema = z
  .string()
  .trim()
  .refine((val) => validateIndianMobile(val, { required: true }).valid, {
    message: 'Enter a valid 10-digit Indian mobile number (starting with 6–9)',
  });

/**
 * Normalise phone to +91XXXXXXXXXX format
 */
export function normalizePhone(phone: string): string {
  const res = validateIndianMobile(phone, { required: true });
  return res.valid ? `+91${res.value}` : '';
}

/**
 * Indian vehicle registration: State/UT format (e.g. UP70AB1234) or BH series (e.g. 22BH1234AA)
 */
export const vehicleRegistrationSchema = z
  .string()
  .trim()
  .toUpperCase()
  .refine((val) => validateVehicleRegistration(val, { required: true }).valid, {
    message: 'Enter a valid Indian registration number (e.g. UP70AB1234) or BH series (e.g. 22BH1234AA)',
  });

/**
 * Positive integer (for quantities, stock counts)
 */
export const positiveIntSchema = z.number().int().nonnegative();

/**
 * Monetary amount in paise (positive integer)
 */
export const paiseAmountSchema = z.number().int().nonnegative();
