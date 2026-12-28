import { View } from 'react-native';
import { AppText } from './AppText';
import { Button } from './Button';
import { Icon } from './Icon';
import type { IconName } from './Icon';

export interface EmptyStateProps {
  title: string;
  message?: string;
  icon?: IconName;
  action?: { label: string; onPress: () => void };
  className?: string;
}

export const EmptyState = ({ title, message, icon = 'search', action, className = '' }: EmptyStateProps) => (
  <View className={`items-center gap-3 px-4 py-10 ${className}`.trim()}>
    <Icon name={icon} size={40} tone="soft" />
    <AppText variant="heading" className="text-center">
      {title}
    </AppText>
    {message ? (
      <AppText tone="soft" className="text-center">
        {message}
      </AppText>
    ) : null}
    {action ? <Button title={action.label} onPress={action.onPress} variant="outline" className="mt-2 self-stretch" /> : null}
  </View>
);
