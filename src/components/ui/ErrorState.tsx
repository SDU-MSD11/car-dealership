import { View } from 'react-native';
import { AppText } from './AppText';
import { Button } from './Button';
import { Icon } from './Icon';

export interface ErrorStateProps {
  title?: string;
  message?: string;
  onRetry?: () => void;
  retryLabel?: string;
  className?: string;
}

/** Warning icon, message and a "Try again" button. */
export const ErrorState = ({
  title = 'Something went wrong',
  message = 'Check your connection and try again.',
  onRetry,
  retryLabel = 'Try again',
  className = '',
}: ErrorStateProps) => (
  <View accessibilityRole="alert" className={`items-center gap-3 px-4 py-10 ${className}`.trim()}>
    <Icon name="warning-solid" size={48} />
    <AppText variant="heading" className="text-center">
      {title}
    </AppText>
    <AppText tone="soft" className="text-center">
      {message}
    </AppText>
    {onRetry ? <Button title={retryLabel} onPress={onRetry} variant="outline" className="mt-2 self-stretch" /> : null}
  </View>
);
