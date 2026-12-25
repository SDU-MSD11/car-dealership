import { useState } from 'react';
import { View } from 'react-native';
import { AppText, Button, TextField } from '@/components/ui';
import type { AddCardInput } from '@/utils/api';
import { formatCardNumber, formatExpiry, toCardInput, validateCardForm } from '../utils/card';
import type { CardFormErrors } from '../utils/card';

export interface CardFormProps {
  /**
   * Receives brand, last4 and expiry ONLY. The typed number never leaves this component.
   * Resolve with `false` when saving failed: the form then keeps what was typed so only the fix needs retyping.
   */
  onSubmit: (card: AddCardInput) => Promise<boolean | void> | boolean | void;
  onCancel?: () => void;
  /** Error from the server after submitting (shown under the form). */
  error?: string | null;
}

/**
 * Add-card form. The full number lives only in this component's state: it is kept while the server has not accepted
 * the card (an error must not mean typing everything again) and wiped on success. Component state disappears with the form, so closing it wipes it too.
 * No CVC is ever asked for. Autofill and password managers are told to stay away from the fields.
 */
const NO_AUTOFILL = {
  autoComplete: 'off',
  autoCorrect: false,
  autoCapitalize: 'none',
  spellCheck: false,
  textContentType: 'none',
  importantForAutofill: 'noExcludeDescendants',
} as const;

export const CardForm = ({ onSubmit, onCancel, error }: CardFormProps) => {
  const [number, setNumber] = useState('');
  const [expiry, setExpiry] = useState('');
  const [errors, setErrors] = useState<CardFormErrors>({});
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (busy) return;
    const found = validateCardForm(number, expiry);
    setErrors(found);
    if (found.number || found.expiry) return;
    const card = toCardInput(number, expiry);
    setBusy(true);
    let saved = true;
    try {
      saved = (await onSubmit(card)) !== false;
    } catch {
      saved = false;
    } finally {
      setBusy(false);
    }
    if (saved) {
      setNumber('');
      setExpiry('');
    }
  };

  return (
    <View className="gap-4">
      <TextField
        label="Card number"
        value={number}
        onChangeText={(t) => setNumber(formatCardNumber(t))}
        error={errors.number}
        keyboardType="number-pad"
        inputMode="numeric"
        {...NO_AUTOFILL}
        maxLength={23}
        placeholder="1234 5678 9012 3456"
        testID="card-number-input"
      />
      <TextField
        label="Expiry date"
        value={expiry}
        onChangeText={(t) => setExpiry(formatExpiry(t))}
        error={errors.expiry}
        keyboardType="number-pad"
        inputMode="numeric"
        {...NO_AUTOFILL}
        maxLength={5}
        placeholder="MM/YY"
        testID="card-expiry-input"
      />
      <AppText variant="small" tone="soft">
        Payments are simulated in this demo. Only the card type, last 4 digits and expiry date are saved. The full number is never stored or sent, and no security code is needed.
      </AppText>
      {error ? (
        <AppText variant="small" tone="negative" accessibilityRole="alert">
          {error}
        </AppText>
      ) : null}
      <View className="flex-row gap-3">
        {onCancel ? <Button title="Cancel" variant="outline" onPress={onCancel} className="flex-1" /> : null}
        <Button title="Save card" onPress={submit} loading={busy} className="flex-1" />
      </View>
    </View>
  );
};
