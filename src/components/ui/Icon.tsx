import type { ReactNode } from 'react';
import { Platform } from 'react-native';
import Svg, { Circle, Path, Polygon, Polyline, Rect } from 'react-native-svg';
import { useTheme } from '@/hooks/useTheme';
import type { ThemeColors } from '@/utils/theme';

export type IconName =
  | 'home'
  | 'key'
  | 'person'
  | 'chat-question'
  | 'search'
  | 'crosshair'
  | 'filters'
  | 'sliders'
  | 'chevron-left'
  | 'chevron-right'
  | 'chevron-up'
  | 'chevron-down'
  | 'warning'
  | 'seat'
  | 'gearbox'
  | 'fuel'
  | 'bag'
  | 'check'
  | 'calendar'
  | 'clock'
  | 'pin'
  | 'card'
  | 'navigation'
  | 'gift'
  | 'logout'
  | 'phone'
  | 'eye'
  | 'eye-off'
  | 'tag'
  | 'close'
  | 'trash'
  | 'plus'
  | 'success-solid'
  | 'danger-solid'
  | 'warning-solid';

export type IconTone = 'icon' | 'ink' | 'soft' | 'inverse' | 'link' | 'positive' | 'negative' | 'caution';

export interface IconProps {
  name: IconName;
  size?: number;
  /** Colour token (default `icon`, the blue-grey of the design). */
  tone?: IconTone;
  /** Raw colour override. Prefer `tone` so high contrast keeps working. */
  color?: string;
  strokeWidth?: number;
  /** Enlarges the glyph inside its box (1 = as drawn) without changing the layout size. Line icons only. */
  scale?: number;
  testID?: string;
}

const TONE_KEY: Record<IconTone, keyof ThemeColors> = {
  icon: 'icon',
  ink: 'ink',
  soft: 'inkSoft',
  inverse: 'onDark',
  link: 'link',
  positive: 'positive',
  negative: 'negative',
  caution: 'caution',
};

type Draw = (c: string) => ReactNode;

/** Line icons on a 24px grid, round caps. `c` is the stroke colour. */
const OUTLINE: Record<Exclude<IconName, 'success-solid' | 'danger-solid' | 'warning-solid'>, Draw> = {
  home: () => (
    <>
      <Path d="M3.5 11.2 12 3.8l8.5 7.4" />
      <Path d="M5.8 9.8V20h4.4v-5.6h3.6V20h4.4V9.8" />
    </>
  ),
  key: () => (
    <>
      <Circle cx="7.5" cy="15.5" r="3.6" />
      <Path d="m10.3 13.2 8.7-8.7M16 7.5l2.6 2.6M13.6 9.9l1.8 1.8" />
    </>
  ),
  person: () => (
    <>
      <Circle cx="12" cy="8" r="3.6" />
      <Path d="M4.8 20.2c0-3.9 3.1-6.2 7.2-6.2s7.2 2.3 7.2 6.2" />
    </>
  ),
  'chat-question': () => (
    <>
      <Path d="M5.5 3.8h13a1.7 1.7 0 0 1 1.7 1.7v9.2a1.7 1.7 0 0 1-1.7 1.7h-6.3L8.4 20.2v-3.8H5.5a1.7 1.7 0 0 1-1.7-1.7V5.5a1.7 1.7 0 0 1 1.7-1.7z" />
      <Path d="M9.8 8.6c0-1.1.9-1.8 2.2-1.8s2.2.7 2.2 1.7c0 1.4-2.2 1.5-2.2 3.1" />
      <Path d="M12 13.4v.2" />
    </>
  ),
  search: () => (
    <>
      <Circle cx="10.8" cy="10.8" r="6.3" />
      <Path d="m15.5 15.5 5 5" />
    </>
  ),
  crosshair: () => (
    <>
      <Circle cx="12" cy="12" r="5.2" />
      <Path d="M12 2.8v4M12 17.2v4M2.8 12h4M17.2 12h4" />
    </>
  ),
  filters: () => (
    <>
      <Path d="M3.5 8h6M15 8h5.5M3.5 16h2M11 16h9.5" />
      <Circle cx="12" cy="8" r="2.4" />
      <Circle cx="8" cy="16" r="2.4" />
    </>
  ),
  sliders: () => (
    <>
      <Path d="M3.5 6h4.5M13.5 6h7M3.5 12h8M17 12h3.5M3.5 18h2M11 18h9.5" />
      <Circle cx="10.5" cy="6" r="2.2" />
      <Circle cx="14.5" cy="12" r="2.2" />
      <Circle cx="8" cy="18" r="2.2" />
    </>
  ),
  'chevron-left': () => <Polyline points="14.5,5.5 8,12 14.5,18.5" />,
  'chevron-right': () => <Polyline points="9.5,5.5 16,12 9.5,18.5" />,
  'chevron-up': () => <Polyline points="5.5,14.5 12,8 18.5,14.5" />,
  'chevron-down': () => <Polyline points="5.5,9.5 12,16 18.5,9.5" />,
  warning: () => (
    <>
      <Path d="M12 3.6 21.4 20H2.6z" />
      <Path d="M12 10v4.4M12 17.2v.2" />
    </>
  ),
  seat: () => (
    <>
      <Path d="M6.5 3.8 8 14.5h7.6l1.4 6" />
      <Path d="M8 14.5 7.4 20.2M5.2 20.2h4.4M15.6 20.2h4.4" />
    </>
  ),
  gearbox: () => (
    <>
      <Circle cx="6" cy="4.8" r="1.8" />
      <Circle cx="12" cy="4.8" r="1.8" />
      <Circle cx="18" cy="4.8" r="1.8" />
      <Circle cx="6" cy="19.2" r="1.8" />
      <Circle cx="12" cy="19.2" r="1.8" />
      <Circle cx="18" cy="19.2" r="1.8" />
      <Path d="M6 6.6v10.8M12 6.6v10.8M18 6.6v10.8M6 12h12" />
    </>
  ),
  fuel: () => (
    <>
      <Path d="M4.5 20.5V5.2a1.4 1.4 0 0 1 1.4-1.4h7.2a1.4 1.4 0 0 1 1.4 1.4v15.3M3.3 20.5h12.4" />
      <Rect x="7" y="6.5" width="5" height="4.2" rx="0.6" />
      <Path d="M14.5 9.5h1.6a1.8 1.8 0 0 1 1.8 1.8v5a1.6 1.6 0 0 0 3.2 0V8.4l-2.6-2.6" />
    </>
  ),
  bag: () => (
    <>
      <Rect x="3.5" y="7.5" width="17" height="13" rx="1.8" />
      <Path d="M8.8 7.5V5.2a1 1 0 0 1 1-1h4.4a1 1 0 0 1 1 1v2.3" />
    </>
  ),
  check: () => <Polyline points="4.8,12.6 9.6,17.2 19.2,7" />,
  calendar: () => (
    <>
      <Rect x="3.8" y="5" width="16.4" height="15.2" rx="2" />
      <Path d="M3.8 10h16.4M8 3v4M16 3v4" />
    </>
  ),
  clock: () => (
    <>
      <Circle cx="12" cy="12" r="8.6" />
      <Path d="M12 7v5.2l3.2 2" />
    </>
  ),
  pin: () => (
    <>
      <Path d="M12 21.2s6.4-5.6 6.4-11.2a6.4 6.4 0 0 0-12.8 0c0 5.6 6.4 11.2 6.4 11.2z" />
      <Circle cx="12" cy="10" r="2.3" />
    </>
  ),
  card: () => (
    <>
      <Rect x="2.8" y="5" width="18.4" height="14" rx="2.2" />
      <Path d="M2.8 10h18.4M6.2 15h4" />
    </>
  ),
  navigation: () => <Path d="M20.4 3.6 3.8 10.8l7 2.4 2.4 7z" />,
  gift: () => (
    <>
      <Rect x="4" y="10.5" width="16" height="9.8" rx="1.2" />
      <Rect x="3" y="7" width="18" height="3.5" rx="1" />
      <Path d="M12 7v13.3M12 7c-.9-2.8-4.8-3.4-4.8-1.2C7.2 7.2 9.2 7 12 7zM12 7c.9-2.8 4.8-3.4 4.8-1.2C16.8 7.2 14.8 7 12 7z" />
    </>
  ),
  logout: () => (
    <>
      <Path d="M10 3.8H5.8a1.2 1.2 0 0 0-1.2 1.2v14a1.2 1.2 0 0 0 1.2 1.2H10" />
      <Path d="M9.5 12h11M16.6 7.8 20.8 12l-4.2 4.2" />
    </>
  ),
  phone: () => (
    <Path d="M5.2 3.8h3.6l1.9 4.6-2.3 1.5a11.2 11.2 0 0 0 5.2 5.2l1.5-2.3 4.6 1.9v3.6a1.4 1.4 0 0 1-1.5 1.4A16.6 16.6 0 0 1 3.8 5.3a1.4 1.4 0 0 1 1.4-1.5z" />
  ),
  eye: () => (
    <>
      <Path d="M2.2 12S5.8 5.4 12 5.4 21.8 12 21.8 12 18.2 18.6 12 18.6 2.2 12 2.2 12z" />
      <Circle cx="12" cy="12" r="3" />
    </>
  ),
  'eye-off': () => (
    <>
      <Path d="M2.2 12S5.8 5.4 12 5.4 21.8 12 21.8 12 18.2 18.6 12 18.6 2.2 12 2.2 12z" />
      <Circle cx="12" cy="12" r="3" />
      <Path d="m4 4 16 16" />
    </>
  ),
  tag: () => (
    <>
      <Path d="M3.4 4.4v7.2c0 .3.1.6.3.8l8.1 8.1c.4.4 1 .4 1.4 0l6.9-6.9c.4-.4.4-1 0-1.4L12 4.1a1.1 1.1 0 0 0-.8-.3H4a.6.6 0 0 0-.6.6z" />
      <Circle cx="8.2" cy="8.4" r="0.9" />
    </>
  ),
  close: () => <Path d="m6 6 12 12M18 6 6 18" />,
  trash: () => (
    <>
      <Path d="M3.8 7h16.4M9 7V4.2h6V7M5.8 7l1 13h10.4l1-13M10 11v6M14 11v6" />
    </>
  ),
  plus: () => <Path d="M12 5v14M5 12h14" />,
};

/** Icons are decorative; the control around them carries the label. React DOM rejects the native props. */
const HIDDEN_FROM_ACCESSIBILITY =
  Platform.OS === 'web'
    ? { 'aria-hidden': true }
    : ({ accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' } as const);

/** One icon set, drawn with react-native-svg. Result icons are solid and keep their own colours. */
export const Icon = ({ name, size = 24, tone = 'icon', color, strokeWidth = 1.8, scale = 1, testID }: IconProps) => {
  const { colors } = useTheme();

  if (name === 'success-solid') {
    return (
      <Svg width={size} height={size} viewBox="2 2 44 44" testID={testID} {...HIDDEN_FROM_ACCESSIBILITY}>
        <Circle cx="24" cy="24" r="22" fill={colors.positive} />
        <Polyline points="13,25 21,33 35,16" fill="none" stroke="#0d070a" strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" />
      </Svg>
    );
  }
  if (name === 'danger-solid') {
    return (
      <Svg width={size} height={size} viewBox="3 3 42 42" testID={testID} {...HIDDEN_FROM_ACCESSIBILITY}>
        <Polygon points="16,3 32,3 45,16 45,32 32,45 16,45 3,32 3,16" fill={colors.negative} />
        <Path d="m16 16 16 16M32 16 16 32" stroke="#ffffff" strokeWidth={5} strokeLinecap="round" />
      </Svg>
    );
  }
  if (name === 'warning-solid') {
    return (
      <Svg width={size} height={size} viewBox="3 3 42 42" testID={testID} {...HIDDEN_FROM_ACCESSIBILITY}>
        <Path d="M24 4.5c1.1 0 2 .6 2.6 1.6l17.6 30.6c1.1 2-.3 4.3-2.6 4.3H6.4c-2.3 0-3.7-2.3-2.6-4.3L21.4 6.1c.6-1 1.5-1.6 2.6-1.6z" fill={colors.caution} />
        <Path d="M24 16.5v13" stroke="#0d070a" strokeWidth={4.5} strokeLinecap="round" />
        <Circle cx="24" cy="35" r="2.6" fill="#0d070a" />
      </Svg>
    );
  }

  const stroke = color ?? colors[TONE_KEY[tone]];
  return (
    <Svg
      width={size}
      height={size}
      viewBox={scale === 1 ? '0 0 24 24' : `${12 - 12 / scale} ${12 - 12 / scale} ${24 / scale} ${24 / scale}`}
      fill="none"
      stroke={stroke}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      testID={testID}
      {...HIDDEN_FROM_ACCESSIBILITY}
    >
      {OUTLINE[name](stroke)}
    </Svg>
  );
};

export const ICON_NAMES = [
  ...(Object.keys(OUTLINE) as IconName[]),
  'success-solid',
  'danger-solid',
  'warning-solid',
] as IconName[];
