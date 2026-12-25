import { View } from 'react-native';
import { AppText } from '@/components/ui/AppText';
import { Chip } from '@/components/ui/Chip';
import { SegmentSlider } from '@/components/ui/SegmentSlider';
import type { CarSort, Fuel, Transmission } from '@/utils/api';
import { formatKr } from '@/utils/format';
import { useCarStore } from '../store/useCarStore';

const SORTS: { value: CarSort; label: string }[] = [
  { value: 'distance', label: 'Nearest' },
  { value: 'price', label: 'Lowest price' },
  { value: 'seats', label: 'Most seats' },
];
const FUELS: { value: Fuel; label: string }[] = [
  { value: 'petrol', label: 'Petrol' },
  { value: 'diesel', label: 'Diesel' },
  { value: 'electric', label: 'Electric' },
  { value: 'hybrid', label: 'Hybrid' },
];
const GEARBOXES: { value: Transmission | null; label: string }[] = [
  { value: null, label: 'Any' },
  { value: 'Manual', label: 'Manual' },
  { value: 'Automatic', label: 'Automatic' },
];
const SEATS: { value: number | null; label: string }[] = [
  { value: null, label: 'Any' },
  { value: 4, label: '4+' },
  { value: 5, label: '5+' },
  { value: 7, label: '7+' },
];
export const PRICE_STEPS = ['any', '300', '400', '500', '600'] as const;
type PriceStep = (typeof PRICE_STEPS)[number];
const PRICE_OPTIONS = PRICE_STEPS.map((value) => ({ value, label: value === 'any' ? 'Any' : formatKr(Number(value)) }));

const Section = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <View className="gap-3">
    <AppText variant="subheading" accessibilityRole="header">
      {title}
    </AppText>
    {children}
  </View>
);

/** Sort and filter controls. Every change is applied to the car store straight away. */
export const CarFilterForm = () => {
  const filters = useCarStore((s) => s.filters);
  const sort = useCarStore((s) => s.sort);
  const setFilters = useCarStore((s) => s.setFilters);
  const setSort = useCarStore((s) => s.setSort);

  const priceStep: PriceStep = filters.maxPrice === null ? 'any' : (String(filters.maxPrice) as PriceStep);
  const priceKnown = PRICE_STEPS.includes(priceStep);

  const toggleFuel = (fuel: Fuel) =>
    setFilters({ fuel: filters.fuel.includes(fuel) ? filters.fuel.filter((f) => f !== fuel) : [...filters.fuel, fuel] });

  return (
    <View testID="car-filter-form" className="gap-6">
      <Section title="Sort by">
        <View className="flex-row flex-wrap gap-2">
          {SORTS.map((o) => (
            <Chip key={o.value} testID={`sort-${o.value}`} label={o.label} selected={sort === o.value} onPress={() => setSort(o.value)} />
          ))}
        </View>
      </Section>
      <Section title="Fuel">
        <View className="flex-row flex-wrap gap-2">
          {FUELS.map((o) => (
            <Chip
              key={o.value}
              testID={`fuel-${o.value}`}
              label={o.label}
              selected={filters.fuel.includes(o.value)}
              onPress={() => toggleFuel(o.value)}
            />
          ))}
        </View>
      </Section>
      <Section title="Gearbox">
        <View className="flex-row flex-wrap gap-2">
          {GEARBOXES.map((o) => (
            <Chip
              key={o.label}
              testID={`gearbox-${o.label.toLowerCase()}`}
              label={o.label}
              selected={filters.transmission === o.value}
              onPress={() => setFilters({ transmission: o.value })}
            />
          ))}
        </View>
      </Section>
      <Section title="Seats">
        <View className="flex-row flex-wrap gap-2">
          {SEATS.map((o) => (
            <Chip
              key={o.label}
              testID={`seats-${o.label}`}
              label={o.label}
              selected={filters.minSeats === o.value}
              onPress={() => setFilters({ minSeats: o.value })}
            />
          ))}
        </View>
      </Section>
      <Section title="Price per day">
        <AppText tone="soft">{filters.maxPrice === null ? 'Any price' : `Up to ${formatKr(filters.maxPrice)} per day`}</AppText>
        <SegmentSlider<PriceStep>
          testID="max-price-slider"
          label="Maximum price per day"
          options={PRICE_OPTIONS}
          value={priceKnown ? priceStep : 'any'}
          onChange={(v) => setFilters({ maxPrice: v === 'any' ? null : Number(v) })}
        />
      </Section>
    </View>
  );
};
