import { Pressable, View } from 'react-native';
import { AppText } from './AppText';
import { Icon } from './Icon';

export interface CheckboxProps {
  value: boolean;
  onValueChange: (value: boolean) => void;
  label: string;
  /** Box on the left of the label (default: box on the right, as in Settings). */
  boxFirst?: boolean;
  disabled?: boolean;
  testID?: string;
}

export const Checkbox = ({ value, onValueChange, label, boxFirst = false, disabled = false, testID }: CheckboxProps) => {
  const box = (
    <View className={`h-6 w-6 items-center justify-center rounded-[6px] border-2 ${value ? 'border-dark bg-dark' : 'border-outline bg-card'}`}>
      {value ? <Icon name="check" size={16} tone="inverse" strokeWidth={2.6} /> : null}
    </View>
  );
  return (
    <Pressable
      testID={testID}
      accessibilityRole="checkbox"
      accessibilityLabel={label}
      accessibilityState={{ checked: value, disabled }}
      disabled={disabled}
      onPress={() => onValueChange(!value)}
      className={`min-h-touch flex-row items-center gap-3 ${boxFirst ? '' : 'justify-between'} ${disabled ? 'opacity-50' : ''}`}
    >
      {boxFirst ? box : null}
      <AppText className={boxFirst ? 'flex-1' : ''}>{label}</AppText>
      {boxFirst ? null : box}
    </Pressable>
  );
};
