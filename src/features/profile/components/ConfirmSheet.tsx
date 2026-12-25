import type { ReactNode } from 'react';
import { View } from 'react-native';
import { AppText, BottomSheet, Button } from '@/components/ui';

export interface ConfirmSheetProps {
  visible: boolean;
  title: string;
  message?: string;
  confirmLabel: string;
  cancelLabel?: string;
  onConfirm: () => void;
  onCancel: () => void;
  loading?: boolean;
  confirmDisabled?: boolean;
  /** Error shown above the buttons. */
  error?: string | null;
  /** Extra content between the message and the buttons (a password field, a checkbox). */
  children?: ReactNode;
}

/** Confirmation in a bottom sheet. Alert.alert does nothing on web, so every confirmation uses this. */
export const ConfirmSheet = ({
  visible,
  title,
  message,
  confirmLabel,
  cancelLabel = 'Cancel',
  onConfirm,
  onCancel,
  loading = false,
  confirmDisabled = false,
  error,
  children,
}: ConfirmSheetProps) => (
  <BottomSheet visible={visible} title={title} onClose={loading ? () => undefined : onCancel}>
    <View className="gap-4">
      {message ? <AppText>{message}</AppText> : null}
      {children}
      {error ? (
        <AppText tone="negative" accessibilityRole="alert">
          {error}
        </AppText>
      ) : null}
      <View className="flex-row gap-3">
        <Button title={cancelLabel} variant="outline" className="flex-1" onPress={onCancel} disabled={loading} />
        <Button title={confirmLabel} className="flex-1" onPress={onConfirm} loading={loading} disabled={confirmDisabled} />
      </View>
    </View>
  </BottomSheet>
);
