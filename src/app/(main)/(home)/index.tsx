import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, TextInput, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppText } from '@/components/ui/AppText';
import { Icon } from '@/components/ui/Icon';
import { DueBookingBanner, useDueBooking } from '@/features/booking';
import { CarPreviewList, activeFilterCount, useCarStore } from '@/features/cars';
import { DealershipMap, useMapStore } from '@/features/map';
import type { MapPin } from '@/features/map';
import { useTheme } from '@/hooks/useTheme';
import { formatKr } from '@/utils/format';

/** Visible map area above the sheet (px): the sheet starts at y=319 normally and at y=272 when the due banner pushes it up. */
const MAP_HEIGHT = 343;
const MAP_HEIGHT_DUE = 296;
const SHEET_OVERLAP = 24;
/** The map runs under the sheet so its centre sits in the visible part between the search field and the sheet. */
const MAP_EXTRA = 86;
const SEARCH_DEBOUNCE_MS = 350;

const HomeScreen = () => {
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const due = useDueBooking();
  const mapHeight = due ? MAP_HEIGHT_DUE : MAP_HEIGHT;
  const mapFullHeight = mapHeight + MAP_EXTRA;

  const cars = useCarStore((s) => s.cars);
  const selectedCarId = useCarStore((s) => s.selectedCarId);
  const filters = useCarStore((s) => s.filters);
  const load = useCarStore((s) => s.load);
  const setQuery = useCarStore((s) => s.setQuery);
  const selectCar = useCarStore((s) => s.selectCar);
  const setSort = useCarStore((s) => s.setSort);
  const userLocation = useMapStore((s) => s.userLocation);
  const locate = useMapStore((s) => s.locate);

  const [text, setText] = useState(() => useCarStore.getState().query);
  const [locating, setLocating] = useState(false);

  // Reload whenever the screen is shown again (a booking or filters may have changed the list).
  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  // Debounced search: filters the list and the pins.
  const firstRun = useRef(true);
  useEffect(() => {
    if (firstRun.current) {
      firstRun.current = false;
      return;
    }
    const timer = setTimeout(() => {
      setQuery(text);
      void load();
    }, SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [text, setQuery, load]);

  // Sort by distance from the user as soon as a position is known.
  useEffect(() => {
    if (userLocation) void load({ lat: userLocation.latitude, lng: userLocation.longitude });
  }, [userLocation, load]);

  const pins = useMemo<MapPin[]>(
    () => cars.map((c) => ({ id: c.id, latitude: c.latitude, longitude: c.longitude, label: formatKr(c.pricePerDay) })),
    [cars],
  );

  const onSelectPin = (id: string) => {
    if (selectedCarId === id) {
      router.push(`/home/car-details?id=${encodeURIComponent(id)}`);
    } else {
      selectCar(id);
    }
  };

  const onNearMe = async () => {
    if (locating) return;
    setLocating(true);
    try {
      const position = await locate();
      selectCar(null);
      setSort('distance');
      await load(position ? { lat: position.latitude, lng: position.longitude } : null);
    } finally {
      setLocating(false);
    }
  };

  const filterCount = activeFilterCount(filters);

  return (
    <View testID="home-screen" className="flex-1 bg-page">
      <View className="overflow-hidden" style={{ height: mapHeight }}>
        <DealershipMap
          pins={pins}
          selectedId={due ? null : (selectedCarId ?? cars[0]?.id ?? null)}
          onSelectPin={onSelectPin}
          onPressMap={() => router.push('/home/expanded-map')}
          attributionInset={mapFullHeight - (mapHeight - SHEET_OVERLAP) + 4}
          className="absolute left-0 right-0 top-0"
          style={{ height: mapFullHeight }}
        />
        <View className="absolute left-4 right-4" style={{ top: Math.max(insets.top, 44) + 9 }}>
          <View className="h-14 flex-row items-center gap-3 rounded-button border-2 border-outline bg-card px-4">
            <Icon name="search" size={22} tone="ink" />
            <TextInput
              testID="search-input"
              accessibilityLabel="Search by place or car"
              placeholder="Search by place or car"
              placeholderTextColor={colors.inkSoft}
              value={text}
              onChangeText={setText}
              autoCapitalize="none"
              autoCorrect={false}
              returnKeyType="search"
              className="min-h-touch flex-1 font-body text-body text-ink"
            />
            {text.length > 0 ? (
              <Pressable
                testID="clear-search"
                accessibilityRole="button"
                accessibilityLabel="Clear search"
                onPress={() => setText('')}
                hitSlop={8}
                className="h-8 w-8 items-center justify-center"
              >
                <Icon name="close" size={20} tone="soft" />
              </Pressable>
            ) : null}
          </View>
        </View>
        <Pressable
          testID="near-me-button"
          accessibilityRole="button"
          accessibilityLabel="Near me"
          accessibilityState={{ busy: locating }}
          onPress={() => void onNearMe()}
          className="absolute right-4 min-h-[48px] flex-row items-center gap-2 rounded-button border-2 border-outline bg-card px-4 active:opacity-80"
          style={{ bottom: SHEET_OVERLAP + 16 }}
        >
          <Icon name="crosshair" size={22} tone="ink" />
          <AppText variant="bodyStrong">Near me</AppText>
        </Pressable>
      </View>

      <View className="flex-1 rounded-t-sheet bg-page" style={{ marginTop: -SHEET_OVERLAP }}>
        <ScrollView
          testID="home-scroll"
          className="flex-1"
          contentContainerClassName="gap-3 px-4 pb-6 pt-4"
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <DueBookingBanner />
          <View className="flex-row items-center justify-between gap-3">
            <AppText variant="heading" accessibilityRole="header" className="shrink">
              Cars near you
            </AppText>
            <Pressable
              testID="filters-button"
              accessibilityRole="button"
              accessibilityLabel={filterCount > 0 ? `Filters, ${filterCount} active` : 'Filters'}
              onPress={() => router.push('/home/filter-sort')}
              className="min-h-touch flex-row items-center gap-2 rounded-button border-2 border-outline bg-card px-3 active:opacity-80"
            >
              <Icon name="filters" size={20} tone="ink" />
              <AppText variant="bodyStrong">{filterCount > 0 ? `Filters (${filterCount})` : 'Filters'}</AppText>
            </Pressable>
          </View>
          <CarPreviewList primary={!due} />
        </ScrollView>
      </View>
    </View>
  );
};

export default HomeScreen;
