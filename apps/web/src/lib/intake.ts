export type ArrivalMode = 'SELF_DROP_OFF' | 'HOME_PICKUP';

export function parseArrival(body: Record<string, unknown>) {
  const mode = body.arrivalMode === undefined ? 'SELF_DROP_OFF' : body.arrivalMode;
  if (mode !== 'HOME_PICKUP' && mode !== 'SELF_DROP_OFF') return null;
  const address = typeof body.pickupAddress === 'string' ? body.pickupAddress.trim() : '';
  if (mode === 'HOME_PICKUP' && (!address || address.length > 500)) return null;
  return { arrivalMode: mode as ArrivalMode, pickupAddress: mode === 'HOME_PICKUP' ? address : '' };
}
