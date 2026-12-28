import { useCallback, useMemo } from 'react';
import { View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { Screen } from '@/components/layout';
import { AppText } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { CarSummaryCard, goBack, useCarStore } from '@/features/cars';
import { DealershipMap } from '@/features/map';
import type { MapPin } from '@/features/map';
import { formatKr, formatWalk } from '@/utils/format';

const ExpandedMapScreen = () => {
  const cars = useCarStore((s) => s.cars);
  const selectedCarId = useCarStore((s) => s.selectedCarId);
  const selectCar = useCarStore((s) => s.selectCar);
  const load = useCarStore((s) => s.load);
  const selected = cars.find((c) => c.id === selectedCarId) ?? null;

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const pins = useMemo<MapPin[]>(
    () => cars.map((c) => ({ id: c.id, latitude: c.latitude, longitude: c.longitude, label: formatKr(c.pricePerDay) })),
    [cars],
  );

  return (
    <Screen
      title="Map"
      scroll={false}
      contentClassName="gap-3"
      footer={
        <>
          {selected ? (
            <View className="gap-3">
              <CarSummaryCard
                car={selected}
                subtitle={`${formatKr(selected.pricePerDay)} per day, ${formatWalk(selected.walkMinutes, selected.distanceMeters)}`}
                size="sm"
              />
            </View>
          ) : (
            <AppText variant="small" tone="soft" testID="map-hint">
              Tap a price to see the car.
            </AppText>
          )}
          <View className="flex-row gap-3">
            <Button title="Back" variant="outline" iconLeft="chevron-left" onPress={goBack} className="min-w-[100px]" />
            {selected ? (
              <Button
                testID="map-view-car"
                title="View car"
                iconRight="chevron-right"
                onPress={() => router.push(`/home/car-details?id=${encodeURIComponent(selected.id)}`)}
                className="flex-1"
              />
            ) : null}
          </View>
        </>
      }
    >
      <View className="flex-1 overflow-hidden rounded-card border-2 border-outline">
        <DealershipMap
          pins={pins}
          selectedId={selectedCarId}
          onSelectPin={(id) => selectCar(id)}
          zoomControl
          className="flex-1"
        />
      </View>
    </Screen>
  );
};

export default ExpandedMapScreen;
