import { Pressable } from 'react-native';
import type { PressableProps } from 'react-native';
import { AppText } from './AppText';
import { Icon } from './Icon';
import type { IconName } from './Icon';

export interface LinkTextProps extends Omit<PressableProps, 'children' | 'style'> {
  children: string;
  icon?: IconName;
  variant?: 'body' | 'small';
  className?: string;
}

/** Underlined blue text action ("Change", "Forgot password?", "Get directions"). */
export const LinkText = ({ children, icon, variant = 'body', className = '', accessibilityLabel, ...rest }: LinkTextProps) => (
  <Pressable
    accessibilityRole="link"
    accessibilityLabel={accessibilityLabel ?? children}
    hitSlop={8}
    className={`min-h-touch flex-row items-center justify-center gap-1.5 active:opacity-70 ${className}`.trim()}
    {...rest}
  >
    {icon ? <Icon name={icon} tone="link" size={20} /> : null}
    <AppText variant={variant === 'small' ? 'smallStrong' : 'bodyStrong'} tone="link" className="underline">
      {children}
    </AppText>
  </Pressable>
);
