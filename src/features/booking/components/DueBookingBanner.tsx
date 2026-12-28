import { View } from 'react-native';
import { router } from 'expo-router';
import { AppText, Button, Icon } from '@/components/ui';
import { CarIllustration } from '@/features/cars';
import { dayDiff, formatShortDateTime, formatTime } from '@/utils/format';
import { useDueBooking } from '../hooks/useDueBooking';

/** Yellow "Due today" card on Home. Renders nothing unless the active booking is due today or overdue. */
export const DueBookingBanner = () => {
  const booking = useDueBooking();
  if (!booking) return null;

  const overdue = new Date(booking.returnAt).getTime() < Date.now();
  const sameDay = dayDiff(booking.returnAt) === 0;
  const title = overdue
    ? sameDay
      ? `Overdue, was due ${formatTime(booking.returnAt)}`
      : `Overdue since ${formatShortDateTime(booking.returnAt)}`
    : `Due today, ${formatTime(booking.returnAt)}`;
  const carName = `${booking.car.maker} ${booking.car.model}`;

  return (
    <View
      testID="due-booking-banner"
      accessibilityRole="alert"
      className="gap-3 rounded-card border-2 border-caution bg-caution-soft p-3"
    >
      <View className="flex-row items-center gap-3">
        <Icon name="warning-solid" size={40} />
        <View className="min-w-0 flex-1">
          <AppText variant="subheading">
            {title}
          </AppText>
          <AppText>{`Your ${carName}`}</AppText>
        </View>
        <View className="w-[88px]">
          <CarIllustration variant={booking.car.illustration} accessibilityLabel={`${carName} illustration`} />
        </View>
      </View>
      <Button
        title="View booking"
        iconRight="chevron-right"
        onPress={() => router.navigate('/current-booking')}
      />
    </View>
  );
};
