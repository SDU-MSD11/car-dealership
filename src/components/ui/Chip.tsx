import { Pressable } from 'react-native';
import { AppText } from './AppText';

export interface ChipProps {
  label: string;
  selected?: boolean;
  onPress?: () => void;
  size?: 'md' | 'sm';
  testID?: string;
}

/** Pill for filters and map price tags. Selected = dark fill. */
export const Chip = ({ label, selected = false, onPress, size = 'md', testID }: ChipProps) => (
  <Pressable
    testID={testID}
    accessibilityRole="button"
    accessibilityLabel={label}
    accessibilityState={{ selected }}
    onPress={onPress}
    // The small pill is 36px high; the extra 4px above and below make a 44px touch target without changing its look.
    hitSlop={size === 'sm' ? { top: 4, bottom: 4 } : undefined}
    className={`items-center justify-center rounded-full border-2 px-4 active:opacity-80 ${
      size === 'md' ? 'min-h-touch' : 'min-h-[36px]'
    } ${selected ? 'border-accent bg-dark' : 'border-outline bg-card'}`}
  >
    <AppText variant={size === 'md' ? 'bodyStrong' : 'smallStrong'} tone={selected ? 'inverse' : 'ink'}>
      {label}
    </AppText>
  </Pressable>
);
