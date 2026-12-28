import { ActivityIndicator, Pressable } from 'react-native';
import type { PressableProps } from 'react-native';
import { AppText } from './AppText';
import { Icon } from './Icon';
import type { IconName } from './Icon';
import { useTheme } from '@/hooks/useTheme';

export interface ButtonProps extends Omit<PressableProps, 'children' | 'style'> {
  title: string;
  variant?: 'primary' | 'outline';
  iconLeft?: IconName;
  iconRight?: IconName;
  loading?: boolean;
  /** 48px high instead of 56px (cards with several buttons, e.g. rewards). */
  compact?: boolean;
  disabled?: boolean;
  /** Layout only (e.g. `flex-1`, `w-28`). Colours come from `variant`. */
  className?: string;
}

/** 56px high, radius 12. Primary = dark fill, outline = 2px blue-grey border. */
export const Button = ({
  title,
  variant = 'primary',
  iconLeft,
  iconRight,
  loading = false,
  compact = false,
  disabled = false,
  onPress,
  className = '',
  accessibilityLabel,
  ...rest
}: ButtonProps) => {
  const { colors } = useTheme();
  const inactive = disabled || loading;
  const primary = variant === 'primary';
  const base = primary ? 'bg-dark border-2 border-dark' : 'bg-card border-2 border-outline';

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? title}
      accessibilityState={{ disabled: inactive, busy: loading }}
      disabled={inactive}
      onPress={onPress}
      className={`${compact ? 'min-h-[48px]' : 'min-h-button'} flex-row items-center justify-center gap-2 rounded-button px-3 py-2 active:opacity-80 ${base} ${
        disabled ? 'opacity-50' : ''
      } ${className}`.trim()}
      {...rest}
    >
      {loading ? (
        <ActivityIndicator color={primary ? colors.onDark : colors.ink} />
      ) : (
        <>
          {iconLeft ? <Icon name={iconLeft} tone={primary ? 'inverse' : 'ink'} size={24} /> : null}
          <AppText variant="subheading" tone={primary ? 'inverse' : 'ink'} className="shrink text-center">
            {title}
          </AppText>
          {iconRight ? <Icon name={iconRight} tone={primary ? 'inverse' : 'ink'} size={24} scale={iconRight === 'home' ? 1.1 : 1} /> : null}
        </>
      )}
    </Pressable>
  );
};
