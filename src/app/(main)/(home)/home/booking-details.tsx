import { useLocalSearchParams } from 'expo-router';
import { BookingDetailsView } from '@/features/booking';

const BookingDetailsScreen = () => {
  const { carId, sheet } = useLocalSearchParams<{ carId?: string; sheet?: string }>();
  return <BookingDetailsView carId={carId} sheet={sheet} />;
};

export default BookingDetailsScreen;
