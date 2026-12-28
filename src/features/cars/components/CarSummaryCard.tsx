import { View } from 'react-native';
import { AppText } from '@/components/ui/AppText';
import type { Car } from '@/utils/api';
import { CarIllustration } from './CarIllustration';

export type CarSummarySize = 'sm' | 'md' | 'inset' | 'lg';

export interface CarSummaryCardProps {
  car: Pick<Car, 'maker' | 'model' | 'illustration'>;
  /** "349 kr per day", "Held for you for 10 min" ... */
  subtitle: string;
  /** row: name + subtitle left, car right. stacked: big car on top, name left and subtitle right underneath. */
  layout?: 'row' | 'stacked';
  /**
   * row: sm = compact (car 118px, in a result card), inset = car 143px with an 18px name (inside a result card),
   * md = standalone 143px car with a 20px name (default), lg = 178px car in a 104px card (current booking).
   * stacked: md = 224px car (login), lg = 270px car in a 190px card (return).
   */
  size?: CarSummarySize;
  className?: string;
  testID?: string;
}

const ROW: Record<CarSummarySize, { box: string; car: string; name: 'subheading' | 'heading'; subtitle: 'body' }> = {
  sm: { box: 'min-h-[70px] px-3 py-2', car: 'w-[118px]', name: 'subheading', subtitle: 'body' },
  inset: { box: 'min-h-[80px] px-3 py-2', car: 'w-[143px]', name: 'subheading', subtitle: 'body' },
  md: { box: 'min-h-[88px] px-4 py-2', car: 'w-[143px]', name: 'heading', subtitle: 'body' },
  lg: { box: 'min-h-[104px] px-4 py-2', car: 'w-[178px]', name: 'heading', subtitle: 'body' },
};

const STACKED: Record<CarSummarySize, { box: string; car: string; name: 'subheading' | 'heading' }> = {
  sm: { box: 'min-h-[150px]', car: 'w-[190px]', name: 'subheading' },
  inset: { box: 'min-h-[173px]', car: 'w-[224px]', name: 'subheading' },
  md: { box: 'min-h-[173px]', car: 'w-[224px]', name: 'subheading' },
  lg: { box: 'min-h-[190px]', car: 'w-[270px]', name: 'heading' },
};

/** Tinted car banner shown on booking, login and result screens. */
export const CarSummaryCard = ({
  car,
  subtitle,
  layout = 'row',
  size = 'md',
  className = '',
  testID,
}: CarSummaryCardProps) => {
  const name = `${car.maker} ${car.model}`;
  const label = `${name}, ${subtitle}`;

  if (layout === 'stacked') {
    const s = STACKED[size];
    return (
      <View
        testID={testID ?? 'car-summary-card'}
        accessible
        accessibilityLabel={label}
        className={`justify-between gap-4 rounded-card bg-tint px-4 pb-4 pt-7 ${s.box} ${className}`.trim()}
      >
        <View className={`max-w-full shrink self-center ${s.car}`}>
          <CarIllustration variant={car.illustration} accessibilityLabel={`${name} illustration`} />
        </View>
        <View className="flex-row items-end justify-between gap-3">
          <AppText variant={s.name} className="shrink">
            {name}
          </AppText>
          <AppText className="shrink-0">{subtitle}</AppText>
        </View>
      </View>
    );
  }

  const r = ROW[size];
  return (
    <View
      testID={testID ?? 'car-summary-card'}
      accessible
      accessibilityLabel={label}
      className={`flex-row items-center justify-between gap-3 rounded-card bg-tint ${r.box} ${className}`.trim()}
    >
      <View className="min-w-0 flex-1">
        <AppText variant={r.name} numberOfLines={2}>
          {name}
        </AppText>
        <AppText variant={r.subtitle} numberOfLines={2}>
          {subtitle}
        </AppText>
      </View>
      <View className={`shrink ${r.car}`}>
        <CarIllustration variant={car.illustration} accessibilityLabel={`${name} illustration`} />
      </View>
    </View>
  );
};
