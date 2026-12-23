import { Label, Select, Textarea } from '@/components/ui/input';

interface Props {
  mode: string;
  address: string;
  hindi?: boolean;
  error?: string;
  onBlurAddress?: () => void;
  onChange: (mode: string, address: string) => void;
}

export function ArrivalFields({ mode, address, hindi, error, onBlurAddress, onChange }: Props) {
  return (
    <div className="space-y-3">
      <div>
        <Label htmlFor="arrival-mode">
          {hindi ? 'गाड़ी वर्कशॉप कैसे पहुँचेगी?' : 'How will the vehicle arrive?'}
        </Label>
        <Select id="arrival-mode" value={mode} onChange={(e) => onChange(e.target.value, '')}>
          <option value="SELF_DROP_OFF">{hindi ? 'खुद वर्कशॉप लाएँ' : 'Self drop-off'}</option>
          <option value="HOME_PICKUP">{hindi ? 'घर से पिकअप' : 'Home pickup'}</option>
        </Select>
      </div>
      {mode === 'HOME_PICKUP' && (
        <div>
          <Label htmlFor="pickup-address">
            {hindi ? 'पिकअप का पूरा पता *' : 'Pickup address *'}
          </Label>
          <Textarea
            id="pickup-address"
            required
            maxLength={500}
            value={address}
            error={error}
            onBlur={onBlurAddress}
            placeholder={
              hindi
                ? 'मकान नंबर, कॉलोनी और प्रमुख लैंडमार्क (कम से कम 5 अक्षर)'
                : 'House/Flat no., street, and landmark (at least 5 characters)'
            }
            onChange={(e) => onChange(mode, e.target.value)}
          />
        </div>
      )}
    </div>
  );
}
