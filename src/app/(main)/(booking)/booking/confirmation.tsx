import { useLocalSearchParams } from 'expo-router';
import { ConfirmationView } from '@/features/booking';

const ConfirmationScreen = () => {
  const { id, quoted } = useLocalSearchParams<{ id?: string; quoted?: string }>();
  return <ConfirmationView id={id} quoted={quoted} />;
};

export default ConfirmationScreen;
