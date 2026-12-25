import { Pressable, View } from 'react-native';
import { AppText, BottomSheet, Icon } from '@/components/ui';
import type { Zone } from '@/utils/api';

export interface ZoneSheetProps {
  visible: boolean;
  zones: Zone[];
  selectedId: string | null;
  /** The car's own zone: pick-up is always here. */
  pickupZoneId: string;
  onSelect: (zone: Zone) => void;
  onClose: () => void;
}

/** Choose the drop-off zone. The pick-up zone is fixed to where the car is parked. */
export const ZoneSheet = ({ visible, zones, selectedId, pickupZoneId, onSelect, onClose }: ZoneSheetProps) => (
  <BottomSheet visible={visible} onClose={onClose} title="Drop-off zone">
    <AppText tone="soft" className="mb-3">
      You pick the car up in its own zone and can drop it off in any zone.
    </AppText>
    <View>
      {zones.map((zone, i) => {
        const selected = zone.id === selectedId;
        return (
          <Pressable
            key={zone.id}
            accessibilityRole="button"
            accessibilityLabel={`${zone.name}, ${zone.place}`}
            accessibilityState={{ selected }}
            onPress={() => onSelect(zone)}
            className={`min-h-[56px] flex-row items-center gap-3 py-2 active:opacity-70 ${i < zones.length - 1 ? 'border-b border-line' : ''}`}
          >
            <Icon name="pin" />
            <View className="flex-1">
              <AppText variant="bodyStrong">{`${zone.name}, ${zone.place}`}</AppText>
              {zone.id === pickupZoneId ? (
                <AppText variant="small" tone="soft">
                  Where the car is parked
                </AppText>
              ) : null}
            </View>
            {selected ? <Icon name="check" tone="positive" /> : null}
          </Pressable>
        );
      })}
    </View>
  </BottomSheet>
);
