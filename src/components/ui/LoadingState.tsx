import { ActivityIndicator, View } from 'react-native';
import { AppText } from './AppText';
import { useTheme } from '@/hooks/useTheme';

export interface LoadingStateProps {
  label?: string;
  className?: string;
}

export const LoadingState = ({ label = 'Loading...', className = '' }: LoadingStateProps) => {
  const { colors } = useTheme();
  return (
    <View accessible accessibilityRole="progressbar" accessibilityLabel={label} className={`items-center justify-center gap-3 py-10 ${className}`.trim()}>
      <ActivityIndicator size="large" color={colors.outline} />
      <AppText tone="soft">{label}</AppText>
    </View>
  );
};
