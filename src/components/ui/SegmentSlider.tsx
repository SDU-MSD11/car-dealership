import { Pressable, View } from 'react-native';

export interface SegmentOption<T extends string> {
  value: T;
  label: string;
}

export interface SegmentSliderProps<T extends string> {
  options: ReadonlyArray<SegmentOption<T>>;
  value: T;
  onChange: (value: T) => void;
  /** Accessible name ("Text size"). */
  label: string;
  testID?: string;
  /** Layout only (margins). */
  className?: string;
}

const ALIGN = ['items-start', 'items-center', 'items-end'];

/** Discrete slider (the Text size control): a track with a dark knob snapping to equal segments. Tap a segment or swipe with a screen reader. */
export function SegmentSlider<T extends string>({ options, value, onChange, label, testID, className = '' }: SegmentSliderProps<T>) {
  const index = Math.max(0, options.findIndex((o) => o.value === value));
  const step = (delta: number) => {
    const next = options[Math.min(options.length - 1, Math.max(0, index + delta))];
    if (next && next.value !== value) onChange(next.value);
  };

  return (
    <View
      testID={testID}
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={label}
      accessibilityValue={{ text: options[index]?.label }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(e) => step(e.nativeEvent.actionName === 'increment' ? 1 : -1)}
      className={`h-8 justify-center ${className}`.trim()}
    >
      <View className="absolute left-0 right-0 h-2 rounded-full border border-line bg-track" />
      <View className="h-8 flex-row">
        {options.map((option, i) => (
          <Pressable
            key={option.value}
            testID={`segment-${option.value}`}
            accessibilityLabel={option.label}
            accessibilityState={{ selected: i === index }}
            onPress={() => onChange(option.value)}
            hitSlop={{ top: 6, bottom: 6 }}
            className={`h-8 flex-1 justify-center ${options.length === 3 ? ALIGN[i] : i === 0 ? 'items-start' : i === options.length - 1 ? 'items-end' : 'items-center'}`}
          >
            {i === index ? <View className="h-4 w-4 rounded-full bg-dark" /> : null}
          </Pressable>
        ))}
      </View>
    </View>
  );
}
