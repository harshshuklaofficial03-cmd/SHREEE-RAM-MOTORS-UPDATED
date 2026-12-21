import { z } from 'zod';
import { FuelType } from '@srm/types';
import { vehicleRegistrationSchema, positiveIntSchema } from '../helpers';

export const addVehicleSchema = z.object({
  registration_number: vehicleRegistrationSchema,
  make: z.string().trim().min(1, 'Make is required').max(50),
  model: z.string().trim().min(1, 'Model is required').max(50),
  year: z
    .number()
    .int()
    .min(1950, 'Year must be 1950 or later')
    .max(new Date().getFullYear() + 1, 'Year cannot be in the future'),
  fuel_type: z.nativeEnum(FuelType),
  vin: z.string().trim().max(17).optional().or(z.literal('')),
  color: z.string().trim().max(30).optional().or(z.literal('')),
  odometer_km: positiveIntSchema.optional(),
});

export type AddVehicleInput = z.infer<typeof addVehicleSchema>;
