import { useLocalSearchParams } from 'expo-router';
import { BookingFailedView } from '@/features/booking';

const BookingFailedScreen = () => {
  const { carId } = useLocalSearchParams<{ carId?: string }>();
  return <BookingFailedView carId={carId} />;
};

export default BookingFailedScreen;
