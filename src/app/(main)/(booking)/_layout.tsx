import { Stack } from 'expo-router';

/** The Booking tab always opens on the current booking, never on a sub screen (also after a deep link into the group). */
export const unstable_settings = {
  anchor: 'current-booking',
  initialRouteName: 'current-booking',
};

const BookingLayout = () => {
  return <Stack screenOptions={{ headerShown: false }} />;
};

export default BookingLayout;
