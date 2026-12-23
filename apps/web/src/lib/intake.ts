import { validateMeaningfulText } from '@srm/validation';

export type ArrivalMode = 'SELF_DROP_OFF' | 'HOME_PICKUP';

export function parseArrival(body: Record<string, unknown>) {
  const mode = body.arrivalMode === undefined ? 'SELF_DROP_OFF' : body.arrivalMode;
  if (mode !== 'HOME_PICKUP' && mode !== 'SELF_DROP_OFF') return null;
  if (mode === 'SELF_DROP_OFF') {
    return { arrivalMode: mode as ArrivalMode, pickupAddress: '' };
  }
  const addressRes = validateMeaningfulText(body.pickupAddress, {
    labelEn: 'Pickup address',
    labelHi: 'पिकअप पता',
    required: true,
    minLen: 5,
    maxLen: 500,
    minLetters: 2,
  });
  if (!addressRes.valid) return null;
  return { arrivalMode: mode as ArrivalMode, pickupAddress: addressRes.value };
}
