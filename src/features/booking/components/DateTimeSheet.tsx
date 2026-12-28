import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { AppText, BottomSheet, Button, Icon } from '@/components/ui';
import { formatShortDateTime } from '@/utils/format';
import { MINUTE_STEP, clampDate, isDayAllowed, monthGrid } from '../utils/schedule';
import type { DateRange } from '../utils/schedule';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export interface DateTimeSheetProps {
  visible: boolean;
  title: string;
  value: Date;
  /** Earliest and latest moment that can be chosen. */
  range: DateRange;
  /** Short rule shown under the picker ("You can book up to 90 days ahead."). */
  hint?: string;
  onConfirm: (date: Date) => void;
  onClose: () => void;
}

const Stepper = ({
  label,
  display,
  onMinus,
  onPlus,
  minusDisabled,
  plusDisabled,
}: {
  label: string;
  display: string;
  onMinus: () => void;
  onPlus: () => void;
  minusDisabled: boolean;
  plusDisabled: boolean;
}) => (
  <View className="flex-row items-center gap-2">
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Earlier ${label}`}
      disabled={minusDisabled}
      onPress={onMinus}
      className={`h-11 w-11 items-center justify-center rounded-button border-2 border-outline bg-card ${minusDisabled ? 'opacity-40' : 'active:opacity-70'}`}
    >
      <AppText variant="bodyStrong">-</AppText>
    </Pressable>
    <AppText variant="subheading" className="min-w-[36px] text-center" accessibilityLabel={`${label} ${display}`}>
      {display}
    </AppText>
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Later ${label}`}
      disabled={plusDisabled}
      onPress={onPlus}
      className={`h-11 w-11 items-center justify-center rounded-button border-2 border-outline bg-card ${plusDisabled ? 'opacity-40' : 'active:opacity-70'}`}
    >
      <AppText variant="bodyStrong">+</AppText>
    </Pressable>
  </View>
);

/** Date and time picker in a bottom sheet (pure JS). Only moments inside `range` can be chosen. */
export const DateTimeSheet = ({ visible, title, value, range, hint, onConfirm, onClose }: DateTimeSheetProps) => {
  const [draft, setDraft] = useState(value);
  const [cursor, setCursor] = useState({ y: value.getFullYear(), m: value.getMonth() });

  useEffect(() => {
    if (visible) {
      const v = clampDate(value, range);
      setDraft(v);
      setCursor({ y: v.getFullYear(), m: v.getMonth() });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  const pickDay = (day: number) => {
    setDraft(clampDate(new Date(cursor.y, cursor.m, day, draft.getHours(), draft.getMinutes()), range));
  };
  const step = (minutes: number) => setDraft((d) => clampDate(new Date(d.getTime() + minutes * 60000), range));
  const canStep = (minutes: number) => {
    const t = draft.getTime() + minutes * 60000;
    return t >= range.min.getTime() && t <= range.max.getTime();
  };

  const monthIndex = cursor.y * 12 + cursor.m;
  const minIndex = range.min.getFullYear() * 12 + range.min.getMonth();
  const maxIndex = range.max.getFullYear() * 12 + range.max.getMonth();
  const shiftMonth = (delta: number) => {
    const i = monthIndex + delta;
    setCursor({ y: Math.floor(i / 12), m: i % 12 });
  };

  const weeks = monthGrid(cursor.y, cursor.m);
  const selectedDay =
    draft.getFullYear() === cursor.y && draft.getMonth() === cursor.m ? draft.getDate() : -1;

  return (
    <BottomSheet visible={visible} onClose={onClose} title={title}>
      <View className="gap-4">
        <View className="flex-row items-center justify-between">
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Previous month"
            disabled={monthIndex <= minIndex}
            onPress={() => shiftMonth(-1)}
            className={`h-11 w-11 items-center justify-center ${monthIndex <= minIndex ? 'opacity-30' : ''}`}
          >
            <Icon name="chevron-left" tone="ink" />
          </Pressable>
          <AppText variant="subheading" accessibilityRole="header">{`${MONTHS[cursor.m]} ${cursor.y}`}</AppText>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Next month"
            disabled={monthIndex >= maxIndex}
            onPress={() => shiftMonth(1)}
            className={`h-11 w-11 items-center justify-center ${monthIndex >= maxIndex ? 'opacity-30' : ''}`}
          >
            <Icon name="chevron-right" tone="ink" />
          </Pressable>
        </View>

        <View>
          <View className="flex-row">
            {WEEKDAYS.map((w) => (
              <View key={w} className="flex-1 items-center py-1">
                <AppText variant="caption" tone="soft">
                  {w}
                </AppText>
              </View>
            ))}
          </View>
          {weeks.map((week, wi) => (
            <View key={wi} className="flex-row">
              {week.map((day, di) => {
                if (day === null) return <View key={di} className="h-11 flex-1" />;
                const allowed = isDayAllowed(cursor.y, cursor.m, day, range);
                const selected = day === selectedDay;
                return (
                  <Pressable
                    key={di}
                    accessibilityRole="button"
                    accessibilityLabel={`${day} ${MONTHS[cursor.m]}`}
                    accessibilityState={{ selected, disabled: !allowed }}
                    disabled={!allowed}
                    onPress={() => pickDay(day)}
                    className="h-11 flex-1 items-center justify-center"
                  >
                    <View className={`h-10 w-10 items-center justify-center rounded-full ${selected ? 'bg-dark' : ''}`}>
                      <AppText variant={selected ? 'bodyStrong' : 'body'} tone={selected ? 'inverse' : 'ink'} className={allowed ? '' : 'opacity-30'}>
                        {String(day)}
                      </AppText>
                    </View>
                  </Pressable>
                );
              })}
            </View>
          ))}
        </View>

        <View className="flex-row items-center justify-between">
          <AppText variant="bodyStrong">Time</AppText>
          <View className="flex-row items-center gap-3">
            <Stepper
              label="hour"
              display={String(draft.getHours()).padStart(2, '0')}
              onMinus={() => step(-60)}
              onPlus={() => step(60)}
              minusDisabled={!canStep(-60)}
              plusDisabled={!canStep(60)}
            />
            <AppText variant="subheading">:</AppText>
            <Stepper
              label="minutes"
              display={String(draft.getMinutes()).padStart(2, '0')}
              onMinus={() => step(-MINUTE_STEP)}
              onPlus={() => step(MINUTE_STEP)}
              minusDisabled={!canStep(-MINUTE_STEP)}
              plusDisabled={!canStep(MINUTE_STEP)}
            />
          </View>
        </View>

        <View className="rounded-card bg-surface p-3">
          <AppText variant="bodyStrong" testID="datetime-summary">
            {formatShortDateTime(draft)}
          </AppText>
          {hint ? (
            <AppText variant="small" tone="soft">
              {hint}
            </AppText>
          ) : null}
        </View>

        <Button title="Confirm" onPress={() => onConfirm(draft)} />
      </View>
    </BottomSheet>
  );
};
