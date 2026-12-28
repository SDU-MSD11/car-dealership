import { View } from 'react-native';
import { AppText } from './AppText';

export interface StepProgressProps {
  /** 1-based current step. */
  current: number;
  total?: number;
}

/** "Step 1 of 3" text, for the right side of a title row. */
export const StepLabel = ({ current, total = 3 }: StepProgressProps) => (
  <AppText tone="soft" accessibilityLabel={`Step ${current} of ${total}`}>
    {`Step ${current} of ${total}`}
  </AppText>
);

/** The segmented bar: filled blue up to the current step. */
export const StepBars = ({ current, total = 3 }: StepProgressProps) => (
  <View
    testID="step-bars"
    accessibilityRole="progressbar"
    accessibilityValue={{ min: 1, max: total, now: current }}
    className="flex-row gap-1.5"
  >
    {Array.from({ length: total }, (_, i) => (
      <View key={i} testID={`step-segment-${i + 1}`} className={`h-2 flex-1 rounded-full ${i < current ? 'bg-accent' : 'bg-line'}`} />
    ))}
  </View>
);

/** Standalone: label right aligned above the three segments. (Screen renders the label in its title row.) */
export const StepProgress = ({ current, total = 3 }: StepProgressProps) => (
  <View className="gap-2">
    <View className="items-end">
      <StepLabel current={current} total={total} />
    </View>
    <StepBars current={current} total={total} />
  </View>
);
