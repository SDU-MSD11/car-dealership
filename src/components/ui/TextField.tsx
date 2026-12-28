import { useState } from 'react';
import type { ReactNode } from 'react';
import { TextInput, View } from 'react-native';
import type { TextInputProps } from 'react-native';
import { AppText } from './AppText';
import { LinkText } from './LinkText';
import { useTheme } from '@/hooks/useTheme';

export interface TextFieldProps extends Omit<TextInputProps, 'style'> {
  label?: string;
  error?: string | null;
  /** Rendered inside the field on the right (e.g. a LinkText). */
  right?: ReactNode;
  /** Password field with a built-in Show / Hide toggle. */
  passwordToggle?: boolean;
  /** Narrower side padding (14px) for half-width fields. */
  dense?: boolean;
  className?: string;
}

/** Labelled input, 2px blue-grey border, red border + message on error. */
export const TextField = ({
  label,
  error,
  right,
  passwordToggle = false,
  dense = false,
  multiline = false,
  className = '',
  accessibilityLabel,
  onFocus,
  onBlur,
  ...rest
}: TextFieldProps) => {
  const { colors } = useTheme();
  const [hidden, setHidden] = useState(true);
  const [focused, setFocused] = useState(false);
  const secure = passwordToggle ? hidden : rest.secureTextEntry;

  return (
    <View className={`gap-1.5 ${className}`.trim()}>
      {label ? <AppText variant="bodyStrong">{label}</AppText> : null}
      <View
        className={`rounded-button border-2 bg-card ${dense ? 'px-[14px]' : 'px-4'} ${error ? 'border-negative' : focused ? 'border-link' : 'border-outline'} ${
          multiline ? 'min-h-[142px] py-3' : 'min-h-button flex-row items-center'
        }`}
      >
        <TextInput
          accessibilityLabel={accessibilityLabel ?? label}
          placeholderTextColor={colors.inkSoft}
          multiline={multiline}
          textAlignVertical={multiline ? 'top' : 'center'}
          className={`font-body text-body text-ink outline-none ${multiline ? 'min-h-[110px]' : 'min-h-touch min-w-0 flex-1'}`}
          {...rest}
          onFocus={(e) => {
            setFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            onBlur?.(e);
          }}
          secureTextEntry={secure}
        />
        {passwordToggle ? (
          <LinkText icon={hidden ? 'eye' : 'eye-off'} onPress={() => setHidden((h) => !h)}>
            {hidden ? 'Show' : 'Hide'}
          </LinkText>
        ) : (
          right
        )}
      </View>
      {error ? (
        <AppText variant="small" tone="negative" accessibilityRole="alert">
          {error}
        </AppText>
      ) : null}
    </View>
  );
};
