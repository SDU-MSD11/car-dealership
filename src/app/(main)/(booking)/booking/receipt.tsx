import { useLocalSearchParams } from 'expo-router';
import { ReceiptView } from '@/features/booking';

const ReceiptScreen = () => {
  const { id } = useLocalSearchParams<{ id?: string }>();
  return <ReceiptView id={id} />;
};

export default ReceiptScreen;
