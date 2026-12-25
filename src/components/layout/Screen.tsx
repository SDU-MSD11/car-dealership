import type { ReactNode } from 'react';
import { RefreshControl, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppText } from '@/components/ui/AppText';
import { StepBars, StepLabel } from '@/components/ui/StepProgress';
import { useKeyboardOverlap } from '@/hooks/useKeyboardHeight';

export interface ScreenProps {
  title?: string;
  /** `result` is the larger 30px title used on result screens ("Car booked"). */
  titleVariant?: 'title' | 'result';
  /** Content on the right of the title row (ignored when `step` is set). */
  right?: ReactNode;
  /** "Step n of 3" label at the right and three progress segments under the title. */
  step?: { current: number; total?: number };
  children?: ReactNode;
  /** Pinned under the body, 16px above the tab bar (buttons, price line). */
  footer?: ReactNode;
  /** Scrollable body (default true). Pass false for screens that manage their own scrolling (map, lists). */
  scroll?: boolean;
  /** Pull to refresh. */
  onRefresh?: () => void;
  refreshing?: boolean;
  /** Extra classes for the body content container (default `gap-3`). */
  contentClassName?: string;
  /** Remove the 16px side padding of the body (full bleed map etc.). */
  flush?: boolean;
  testID?: string;
}

/** Standard page: safe area top, title row, optional step progress, scrollable body, pinned footer. The tab bar is rendered by the navigator. */
export const Screen = ({
  title,
  titleVariant = 'title',
  right,
  step,
  children,
  footer,
  scroll = true,
  onRefresh,
  refreshing = false,
  contentClassName = 'gap-3',
  flush = false,
  testID,
}: ScreenProps) => {
  const insets = useSafeAreaInsets();
  // Not KeyboardAvoidingView: on Android it compares the keyboard's screenY with parent-relative coordinates and, with
  // edge-to-edge (no window resize), never reacts. Measuring the real overlap works with and without a resize.
  const { ref, onLayout, overlap } = useKeyboardOverlap();
  const hasHeader = !!title || !!right || !!step;
  const side = flush ? '' : 'px-4';

  return (
    <View
      ref={ref}
      onLayout={onLayout}
      testID={testID}
      className="flex-1 bg-page"
      style={{ paddingTop: Math.max(insets.top, 8), paddingBottom: overlap }}
    >
      {hasHeader ? (
        <View className={`px-4 ${titleVariant === 'result' ? 'pb-4 pt-[6px]' : 'pb-3 pt-[10px]'}`}>
          <View className="flex-row items-center justify-between gap-3">
            {title ? (
              <AppText variant={titleVariant} accessibilityRole="header" className="shrink">
                {title}
              </AppText>
            ) : (
              <View />
            )}
            {step ? (
              <View className="shrink-0">
                <StepLabel current={step.current} total={step.total} />
              </View>
            ) : (
              right
            )}
          </View>
          {step ? (
            <View className="mt-2">
              <StepBars current={step.current} total={step.total} />
            </View>
          ) : null}
        </View>
      ) : null}

      {scroll ? (
        <ScrollView
          className="flex-1"
          contentContainerClassName={`${side} ${footer ? 'pb-0' : 'pb-4'} ${contentClassName}`.trim()}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          refreshControl={onRefresh ? <RefreshControl refreshing={refreshing} onRefresh={onRefresh} /> : undefined}
        >
          {children}
        </ScrollView>
      ) : (
        <View className={`flex-1 ${side}`.trim()}>{children}</View>
      )}

      {footer ? <View className="gap-3 px-4 pb-4 pt-3">{footer}</View> : null}
    </View>
  );
};
