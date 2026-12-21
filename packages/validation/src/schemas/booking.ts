import { z } from 'zod';

export const createBookingSchema = z.object({
  vehicle_id: z.string().uuid('Select a valid vehicle'),
  service_type_id: z.string().uuid('Select a valid service'),
  preferred_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be in YYYY-MM-DD format'),
  preferred_time_slot: z.string().max(20).optional().or(z.literal('')),
  notes: z.string().max(500).optional().or(z.literal('')),
});

export type CreateBookingInput = z.infer<typeof createBookingSchema>;
