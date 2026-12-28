import { useState } from 'react';
import { Checkbox, TextField } from '@/components/ui';
import { toFormError } from '@/features/auth';
import { ConfirmSheet } from '@/features/profile';
import { api } from '@/utils/api';
import { useAuthStore } from '@/store/useAuthStore';

export interface DeleteAccountSheetProps {
  visible: boolean;
  onClose: () => void;
  /** Called after the account is gone and the local session is cleared. */
  onDeleted: () => void;
}

/** Password + explicit confirmation before DELETE /me. A wrong password or an active booking never signs the user out. */
export const DeleteAccountSheet = ({ visible, onClose, onDeleted }: DeleteAccountSheetProps) => {
  const clearSession = useAuthStore((s) => s.clearSession);
  const [password, setPassword] = useState('');
  const [understood, setUnderstood] = useState(false);
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const close = () => {
    setPassword('');
    setUnderstood(false);
    setFieldError(null);
    setError(null);
    onClose();
  };

  const confirm = async () => {
    if (busy) return;
    setFieldError(null);
    setError(null);
    if (!password) {
      setFieldError('Enter your password to confirm.');
      return;
    }
    setBusy(true);
    try {
      await api.deleteMe({ password });
      await clearSession();
      setPassword('');
      setUnderstood(false);
      onDeleted();
    } catch (e) {
      const err = toFormError(e);
      if (err.code === 'INVALID_CREDENTIALS') setFieldError('That password is not correct.');
      else if (err.code === 'ACTIVE_BOOKING_EXISTS') setError('You have an active booking. Return the car first, then delete your account.');
      else if (err.code === 'VALIDATION_ERROR' && err.fields.password) setFieldError(err.fields.password);
      else setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <ConfirmSheet
      visible={visible}
      title="Delete account?"
      message="This permanently deletes your account, profile, cards, rewards and booking history. It cannot be undone."
      confirmLabel="Delete account"
      loading={busy}
      confirmDisabled={!understood}
      error={error}
      onConfirm={confirm}
      onCancel={close}
    >
      <TextField
        label="Password"
        value={password}
        onChangeText={setPassword}
        error={fieldError}
        passwordToggle
        autoCapitalize="none"
        autoComplete="current-password"
        textContentType="password"
        onSubmitEditing={confirm}
      />
      <Checkbox boxFirst value={understood} onValueChange={setUnderstood} label="I understand this cannot be undone" />
    </ConfirmSheet>
  );
};
