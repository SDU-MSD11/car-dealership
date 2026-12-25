import type { ReactNode } from 'react';
import { View } from 'react-native';
import type { ViewProps } from 'react-native';

export interface CardProps extends Omit<ViewProps, 'style'> {
  /** muted = grey-pink surface, tint = blue-grey tint (car hero), raised = outlined with hard bottom shadow. */
  variant?: 'muted' | 'tint' | 'raised';
  /** Inner padding (default true). Turn off for edge to edge rows with dividers. */
  padded?: boolean;
  /** Raised cards only: the hard 4px bottom shadow (default true). Accordions turn it off. */
  shadow?: boolean;
  children?: ReactNode;
  className?: string;
}

export const Card = ({ variant = 'muted', padded = true, shadow = true, className = '', children, ...rest }: CardProps) => {
  const pad = padded ? 'p-4' : '';
  if (variant === 'raised') {
    // The hard 4px shadow is a coloured strip showing below the bordered card (no blur, works everywhere).
    return (
      <View className={`rounded-card ${shadow ? 'bg-raised pb-1' : ''}`.trim()} {...rest}>
        <View className={`overflow-hidden rounded-card border-2 border-outline bg-card ${pad} ${className}`.trim()}>
          {children}
        </View>
      </View>
    );
  }
  return (
    <View
      className={`rounded-card ${variant === 'tint' ? 'bg-tint' : 'bg-surface'} ${pad} ${className}`.trim()}
      {...rest}
    >
      {children}
    </View>
  );
};
