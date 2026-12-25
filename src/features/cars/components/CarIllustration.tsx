import { View } from 'react-native';
import Svg, { Circle, Ellipse, G, Line, Path, Rect } from 'react-native-svg';
import type { CarIllustrationVariant } from '@/utils/api/types';

export interface CarIllustrationProps {
  variant?: CarIllustrationVariant;
  /** Pixel width (default: fill the parent). The height follows the drawing's aspect ratio. */
  width?: number;
  /** Pixel height; used when no width is given. */
  height?: number;
  className?: string;
  accessibilityLabel?: string;
  testID?: string;
}

interface Shape {
  /** Top of the drawing: the SUV roof is taller than the others. */
  top: number;
  body: string;
  windows: string[];
  glare: string[];
  lines: string[];
  highlight: string;
  /** Top left corners of the door handles. */
  handles: [number, number][];
  mirror: string;
  headlight: string;
  tailLight: string;
  /** x, y, width, height */
  rocker: [number, number, number, number];
  bumper: [number, number, number, number];
  wheels: [number, number];
}

interface Palette {
  body: string;
  shade: string;
  line: string;
  highlight: string;
  window: string;
}

// Coordinates were measured on the hi-fi renders at 4x. All variants share one ground line and canvas width.
const LEFT = 24;
const CANVAS_WIDTH = 1132;
const BOTTOM = 494;

const SHAPES: Record<CarIllustrationVariant, Shape> = {
  blue: {
    top: 34,
    body: 'M110 402C75 402 60 360 60 310C60 262 80 222 108 190L215 80C240 54 285 45 340 41C420 35 500 35 560 42C612 48 652 66 690 92C728 118 764 144 800 173C870 178 950 191 1010 213C1065 233 1094 268 1103 330L1104 365C1104 390 1090 402 1065 402Z',
    windows: [
      'M192 171L245 108C262 88 285 80 330 77L476 72L476 177Z',
      'M507 72C565 70 612 80 650 103C682 123 706 146 724 165L704 181L507 177Z',
    ],
    glare: ['M354 91L378 91L333 169L311 167Z', 'M590 86L626 92L582 169L545 167Z'],
    lines: ['M491 72L491 346', 'M198 190C202 245 245 272 290 292', 'M757 192C780 245 772 300 752 346'],
    highlight: 'M108 226C300 203 600 203 800 226C880 234 950 242 1000 247',
    handles: [[379, 237], [515, 237]],
    mirror: 'M703 181C700 160 720 154 735 155C752 157 761 172 762 188L748 203L712 203Z',
    headlight: 'M998 234C1030 242 1060 268 1072 291L1018 280Z',
    tailLight: 'M82 241L130 234L120 285L72 292Z',
    rocker: [300, 346, 580, 56],
    bumper: [1048, 328, 55, 19],
    wheels: [265, 912],
  },
  white: {
    top: 8,
    body: 'M110 400C75 400 60 360 60 310C60 250 76 212 107 175L192 49C206 26 228 20 262 17C350 9 440 9 524 10C575 12 612 16 640 29C672 46 690 56 712 74C742 98 770 124 800 149C862 152 915 162 967 175C1060 200 1092 240 1101 315L1102 362C1102 388 1088 400 1065 400Z',
    windows: [
      'M163 153L212 86C226 66 238 60 262 57L468 42L468 155Z',
      'M499 44C560 42 612 50 654 75C686 95 708 118 726 140L700 159L499 157Z',
    ],
    glare: ['M360 70L378 70L334 146L314 145Z', 'M590 64L624 68L576 148L546 146Z'],
    lines: ['M484 44L484 344', 'M176 172C178 230 226 260 296 278', 'M744 176C774 226 768 290 752 344'],
    highlight: 'M134 198C300 184 600 184 780 200C860 208 930 214 984 220',
    handles: [[379, 217], [515, 217]],
    mirror: 'M700 160C698 140 718 134 732 135C748 137 756 152 757 168L744 184L710 184Z',
    headlight: 'M983 205C1020 212 1056 238 1071 263L1012 250Z',
    tailLight: 'M84 208L134 201L124 252L74 258Z',
    rocker: [300, 344, 580, 56],
    bumper: [1048, 326, 53, 18],
    wheels: [265, 912],
  },
  dark: {
    top: 34,
    body: 'M171 403C138 403 118 376 118 329C118 298 124 270 138 244C162 190 196 140 236 100C262 72 290 60 328 54C385 45 440 43 497 44C560 45 606 52 642 72C690 100 724 148 759 194C806 196 850 200 890 209C932 219 966 232 994 251C1022 272 1034 306 1036 342L1036 372C1036 392 1028 403 1008 403Z',
    windows: [
      'M252 209C262 172 280 146 304 120C326 96 350 84 382 81L465 78L465 209Z',
      'M488 78C548 76 596 86 641 120C670 142 692 168 713 192L707 209L488 209Z',
    ],
    glare: ['M352 98L368 98L330 185L312 185Z', 'M606 96L636 100L592 185L556 183Z'],
    lines: ['M477 78L477 349', 'M262 224C272 250 296 270 340 290', 'M735 222C742 264 742 306 733 349'],
    highlight: 'M136 236C300 216 480 214 660 222C790 228 900 240 1000 256',
    handles: [[378, 250], [515, 250]],
    mirror: 'M706 206C704 184 718 174 732 174C748 175 758 188 760 200L752 214L712 214Z',
    headlight: 'M918 254C950 262 980 288 994 316L936 302Z',
    tailLight: 'M136 252L176 250L168 300L126 303Z',
    rocker: [340, 349, 500, 54],
    bumper: [986, 340, 50, 17],
    wheels: [311, 871],
  },
};

const PALETTES: Record<CarIllustrationVariant, Palette> = {
  blue: { body: '#607597', shade: '#465874', line: '#4b5d7e', highlight: '#8798b5', window: '#1b2029' },
  white: { body: '#d5cdd1', shade: '#a6979f', line: '#a6979f', highlight: '#f0ebee', window: '#1b2029' },
  dark: { body: '#212632', shade: '#141820', line: '#171b24', highlight: '#3e4c66', window: '#1b2029' },
};

const TYRE = '#171217';
const TYRE_FACE = '#2b272c';
const RIM = '#d0c3ca';
const SPOKE = '#7b6b75';
const SHADOW = '#c9cdd1';
const WHEEL_Y = 391;
const SPOKE_ANGLES = [0, 40, 105, 145, 180, 215, 285, 320];

const Wheel = ({ cx }: { cx: number }) => (
  <G>
    <Circle cx={cx} cy={WHEEL_Y} r={102} fill={TYRE} />
    <Circle cx={cx} cy={WHEEL_Y} r={83} fill={TYRE_FACE} />
    <Circle cx={cx} cy={WHEEL_Y + 3} r={54} fill={RIM} />
    {SPOKE_ANGLES.map((angle) => (
      <Line
        key={angle}
        x1={cx}
        y1={WHEEL_Y + 3}
        x2={cx + Math.sin((angle * Math.PI) / 180) * 46}
        y2={WHEEL_Y + 3 - Math.cos((angle * Math.PI) / 180) * 46}
        stroke={SPOKE}
        strokeWidth={12}
      />
    ))}
    <Circle cx={cx} cy={WHEEL_Y + 3} r={16} fill={TYRE_FACE} />
  </G>
);

/** Side view of a rental car, drawn as SVG so it stays sharp at every size. Faces right. */
export const CarIllustration = ({
  variant = 'blue',
  width,
  height,
  className = '',
  accessibilityLabel,
  testID,
}: CarIllustrationProps) => {
  const shape = SHAPES[variant] ?? SHAPES.blue;
  const palette = PALETTES[variant] ?? PALETTES.blue;
  const canvasHeight = BOTTOM - shape.top;
  const size = width !== undefined ? { width } : height !== undefined ? { height } : { width: '100%' as const };
  const [rockerX, rockerY, rockerWidth, rockerHeight] = shape.rocker;
  const [bumperX, bumperY, bumperWidth, bumperHeight] = shape.bumper;

  return (
    <View
      testID={testID ?? `car-illustration-${variant}`}
      accessibilityRole="image"
      accessibilityLabel={accessibilityLabel ?? `${variant} car`}
      className={className}
      style={{ ...size, aspectRatio: CANVAS_WIDTH / canvasHeight }}
    >
      <Svg width="100%" height="100%" viewBox={`${LEFT} ${shape.top} ${CANVAS_WIDTH} ${canvasHeight}`}>
        <Ellipse cx={589} cy={478} rx={549} ry={15} fill={SHADOW} />
        <Path d={shape.body} fill={palette.body} />
        <Rect x={rockerX} y={rockerY} width={rockerWidth} height={rockerHeight} fill={palette.shade} />
        {shape.windows.map((d) => (
          <Path key={d} d={d} fill={palette.window} />
        ))}
        {shape.glare.map((d) => (
          <Path key={d} d={d} fill="#ffffff" opacity={0.18} />
        ))}
        {shape.lines.map((d) => (
          <Path key={d} d={d} stroke={palette.line} strokeWidth={6} fill="none" strokeLinecap="round" />
        ))}
        <Path d={shape.highlight} stroke={palette.highlight} strokeWidth={8} fill="none" strokeLinecap="round" />
        {shape.handles.map(([x, y]) => (
          <Rect key={x} x={x} y={y} width={66} height={14} rx={7} fill={palette.shade} />
        ))}
        <Path d={shape.mirror} fill={palette.shade} />
        <Path d={shape.tailLight} fill={palette.shade} />
        <Path d={shape.headlight} fill="#ffffff" />
        <Rect x={bumperX} y={bumperY} width={bumperWidth} height={bumperHeight} fill={palette.shade} />
        <Wheel cx={shape.wheels[0]} />
        <Wheel cx={shape.wheels[1]} />
      </Svg>
    </View>
  );
};
