import type { ReactNode } from 'react';
import { Modal, Pressable, ScrollView, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppText } from './AppText';
import { Icon } from './Icon';
import { useKeyboardOverlap } from '@/hooks/useKeyboardHeight';
import { useThemeVarsStyle } from '@/hooks/useTheme';

export interface BottomSheetProps {
  visible: boolean;
  onClose: () => void;
  title?: string;
  children: ReactNode;
}

/**
 * Modal sheet sliding up from the bottom. Re-applies the theme variables because a Modal lives outside the app root.
 * The content scrolls when it is taller than the sheet. While the keyboard is open the sheet sits on top of it and
 * shrinks to the space that is left. The overlap is measured, so it is right whether or not the system resized the window.
 * The Modal is edge-to-edge on Android (statusBarTranslucent + navigationBarTranslucent): the dialog window then reaches
 * under the navigation bar, which is what the keyboard calculation (insets.bottom) assumes. React Native already forces
 * this when edge-to-edge is on (ReactModalHostView.kt getters), the prop makes it hold regardless. Needs a phone check.
 * The Android back button closes the sheet (onRequestClose).
 */
export const BottomSheet = ({ visible, onClose, title, children }: BottomSheetProps) => {
  const themeVars = useThemeVarsStyle();
  const insets = useSafeAreaInsets();
  // The full-window wrapper is measured (it never moves); the sheet inside is lifted by what the keyboard really covers.
  const { ref, onLayout, overlap: keyboard } = useKeyboardOverlap();
  const { height: windowHeight } = useWindowDimensions();
  const typing = keyboard > 0;
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent>
      <View ref={ref} onLayout={onLayout} style={themeVars} className="flex-1 justify-end">
        <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={onClose} className="absolute inset-0 bg-black/40" />
        <View
          testID="bottom-sheet"
          className="max-h-[85%] rounded-t-sheet bg-page px-4 pt-4"
          style={
            typing
              ? { marginBottom: keyboard, paddingBottom: 16, maxHeight: Math.max(160, windowHeight - keyboard - insets.top - 8) }
              : { paddingBottom: insets.bottom + 16 }
          }
        >
          <View className="mb-3 flex-row items-center justify-between">
            <AppText variant="heading" accessibilityRole="header">
              {title ?? ''}
            </AppText>
            <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={onClose} hitSlop={8} className="h-11 w-11 items-center justify-center">
              <Icon name="close" tone="ink" />
            </Pressable>
          </View>
          <ScrollView
            className="shrink grow-0"
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
          >
            {children}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
};
