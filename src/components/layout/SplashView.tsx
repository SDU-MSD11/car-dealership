import { View } from 'react-native';
import { AppText } from '@/components/ui/AppText';
import { Icon } from '@/components/ui/Icon';

/** Branded loading view shown while fonts load and the session is restored. Uses no custom font so it can render first. */
export const SplashView = () => (
  <View testID="splash-view" accessibilityLabel="Loading" className="flex-1 items-center justify-center gap-4 bg-dark">
    <View className="h-24 w-24 items-center justify-center rounded-full bg-white/10">
      <Icon name="key" size={56} color="#ffffff" strokeWidth={1.6} />
    </View>
    <AppText variant="title" tone="inverse">
      Car rental
    </AppText>
  </View>
);
