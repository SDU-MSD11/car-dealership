import { useLocalSearchParams } from 'expo-router';
import { ReturnConfirmedView } from '@/features/booking';

const ReturnConfirmedScreen = () => {
  const { id } = useLocalSearchParams<{ id?: string }>();
  return <ReturnConfirmedView id={id} />;
};

export default ReturnConfirmedScreen;
