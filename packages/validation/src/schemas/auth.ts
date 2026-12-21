import { z } from 'zod';
import { indianPhoneSchema } from '../helpers';

/** Login with phone (OTP flow) */
export const phoneLoginSchema = z.object({
  phone: indianPhoneSchema,
});

/** Login with email + password (staff) */
export const emailLoginSchema = z.object({
  email: z.string().trim().email('Enter a valid email address'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
});

/** OTP verification */
export const otpVerifySchema = z.object({
  phone: indianPhoneSchema,
  otp: z
    .string()
    .length(6, 'OTP must be 6 digits')
    .regex(/^\d{6}$/, 'OTP must contain only digits'),
});

/** Customer registration (post-OTP) */
export const customerRegistrationSchema = z.object({
  full_name: z.string().trim().min(2, 'Name must be at least 2 characters').max(100),
  email: z.string().trim().email().optional().or(z.literal('')),
  phone: indianPhoneSchema,
});

export type PhoneLoginInput = z.infer<typeof phoneLoginSchema>;
export type EmailLoginInput = z.infer<typeof emailLoginSchema>;
export type OtpVerifyInput = z.infer<typeof otpVerifySchema>;
export type CustomerRegistrationInput = z.infer<typeof customerRegistrationSchema>;
