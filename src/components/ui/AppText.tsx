import { Text } from 'react-native';
import type { TextProps } from 'react-native';

export type TextVariant =
  | 'display'
  | 'result'
  | 'title'
  | 'heading'
  | 'subheading'
  | 'body'
  | 'bodyStrong'
  | 'small'
  | 'smallStrong'
  | 'caption';

export type TextTone = 'ink' | 'soft' | 'inverse' | 'dark' | 'link' | 'positive' | 'negative';

const VARIANT_CLASS: Record<TextVariant, string> = {
  display: 'font-body-bold text-display',
  result: 'font-body-bold text-result',
  title: 'font-body-bold text-title',
  heading: 'font-body-bold text-heading',
  subheading: 'font-body-bold text-subheading',
  body: 'font-body text-body',
  bodyStrong: 'font-body-bold text-body',
  small: 'font-body text-small',
  smallStrong: 'font-body-bold text-small',
  caption: 'font-body text-caption',
};

const TONE_CLASS: Record<TextTone, string> = {
  ink: 'text-ink',
  soft: 'text-ink-soft',
  inverse: 'text-on-dark',
  dark: 'text-dark',
  link: 'text-link',
  positive: 'text-positive',
  negative: 'text-negative',
};

export interface AppTextProps extends TextProps {
  variant?: TextVariant;
  tone?: TextTone;
  className?: string;
}

/** The only text primitive: font family, size (scales with the text size setting) and colour come from tokens. */
export const AppText = ({ variant = 'body', tone = 'ink', className = '', ...rest }: AppTextProps) => (
  <Text className={`${VARIANT_CLASS[variant]} ${TONE_CLASS[tone]} ${className}`.trim()} {...rest} />
);
