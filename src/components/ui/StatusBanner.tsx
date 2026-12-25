import type { ReactNode } from 'react';
import { View } from 'react-native';
import { AppText } from './AppText';
import { Icon } from './Icon';
import type { IconName } from './Icon';

export type StatusTone = 'success' | 'danger' | 'warning';

export interface StatusBannerProps {
  tone: StatusTone;
  title: string;
  message?: string;
  /** Extra content under the text (buttons, car image, ...). */
  children?: ReactNode;
  /** Hide the solid icon (e.g. when you render your own). */
  hideIcon?: boolean;
  className?: string;
}

const TONES: Record<StatusTone, { box: string; icon: IconName }> = {
  success: { box: 'border-positive bg-positive-soft', icon: 'success-solid' },
  danger: { box: 'border-negative bg-negative-soft', icon: 'danger-solid' },
  warning: { box: 'border-caution bg-caution-soft', icon: 'warning-solid' },
};

/** Coloured result box: 2px coloured border, soft fill, solid icon + title + message. */
export const StatusBanner = ({ tone, title, message, children, hideIcon = false, className = '' }: StatusBannerProps) => {
  const t = TONES[tone];
  return (
    <View
      accessibilityRole={tone === 'danger' ? 'alert' : 'summary'}
      className={`min-h-[112px] justify-center rounded-card border-2 px-4 py-4 ${t.box} ${className}`.trim()}
    >
      <View className="flex-row items-center gap-[18px]">
        {hideIcon ? null : <Icon name={t.icon} size={54} />}
        <View className="flex-1">
          <AppText variant="heading">{title}</AppText>
          {message ? <AppText className="mt-1">{message}</AppText> : null}
        </View>
      </View>
      {children}
    </View>
  );
};
