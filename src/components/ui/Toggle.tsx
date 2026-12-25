import { Pressable, View } from 'react-native';
import { AppText } from './AppText';

export interface ToggleProps {
  value: boolean;
  onValueChange: (value: boolean) => void;
  /** Accessible name, usually the row label ("Return reminders"). */
  label: string;
  disabled?: boolean;
  testID?: string;
}

/** Switch with a bold On / Off word on the left. */
export const Toggle = ({ value, onValueChange, label, disabled = false, testID }: ToggleProps) => (
  <Pressable
    testID={testID}
    accessibilityRole="switch"
    accessibilityLabel={label}
    accessibilityState={{ checked: value, disabled }}
    disabled={disabled}
    onPress={() => onValueChange(!value)}
    className={`min-h-touch flex-row items-center gap-3 ${disabled ? 'opacity-50' : ''}`}
  >
    <AppText variant="bodyStrong">{value ? 'On' : 'Off'}</AppText>
    <View
      className={`h-8 w-14 justify-center rounded-full border-2 px-[2px] ${
        value ? 'items-end border-dark bg-dark' : 'items-start border-outline bg-card'
      }`}
    >
      <View className={`h-6 w-6 rounded-full ${value ? 'bg-on-dark' : 'bg-outline'}`} />
    </View>
  </Pressable>
);
