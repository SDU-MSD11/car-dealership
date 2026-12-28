import type { ReactNode } from 'react';
import { View } from 'react-native';
import { AppText } from './AppText';

export interface InfoRowProps {
  label: string;
  value: ReactNode;
  /** Bold value (default true). Use false for plain secondary values. */
  strong?: boolean;
  /** Divider line under the row (default true; pass false for the last row). */
  divider?: boolean;
  /** Muted label tone (default true). */
  testID?: string;
}

/** "Label ......... Value" row with an optional bottom divider. */
export const InfoRow = ({ label, value, strong = true, divider = true, testID }: InfoRowProps) => (
  <View
    testID={testID}
    accessible
    accessibilityLabel={typeof value === 'string' ? `${label}: ${value}` : label}
    className={`flex-row items-center justify-between gap-4 py-2 ${divider ? 'border-b border-line' : ''}`}
  >
    <AppText tone="soft">{label}</AppText>
    {typeof value === 'string' || typeof value === 'number' ? (
      <AppText variant={strong ? 'bodyStrong' : 'body'} className="shrink text-right">
        {value}
      </AppText>
    ) : (
      value
    )}
  </View>
);

export interface InfoListProps {
  rows: ReadonlyArray<{ label: string; value: ReactNode; strong?: boolean }>;
}

/** InfoRows with dividers between them (none after the last). */
export const InfoList = ({ rows }: InfoListProps) => (
  <View>
    {rows.map((row, i) => (
      <InfoRow key={row.label} label={row.label} value={row.value} strong={row.strong} divider={i < rows.length - 1} />
    ))}
  </View>
);
