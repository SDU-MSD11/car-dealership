import type { ComponentProps } from 'react';
import { Pressable, View } from 'react-native';
import type { Tabs } from 'expo-router';
import { AppText } from '@/components/ui/AppText';
import { Icon } from '@/components/ui/Icon';
import type { IconName } from '@/components/ui/Icon';
import { useKeyboardVisible } from '@/hooks/useKeyboardVisible';

type TabBarFn = NonNullable<ComponentProps<typeof Tabs>['tabBar']>;
export type TabBarProps = Parameters<TabBarFn>[0];

export const TAB_ITEMS: Record<string, { label: string; icon: IconName }> = {
  '(home)': { label: 'Home', icon: 'home' },
  '(booking)': { label: 'Booking', icon: 'key' },
  '(profile)': { label: 'Profile', icon: 'person' },
  support: { label: 'Support', icon: 'chat-question' },
};

/** Bottom bar: icon + label, the active tab gets a dark 56x32 pill and a bold label. Always visible (hidden only while typing). */
export const TabBar = ({ state, navigation, insets }: TabBarProps) => {
  const keyboardVisible = useKeyboardVisible();
  if (keyboardVisible) return null;

  return (
    <View
      accessibilityRole="tablist"
      className="flex-row border-t border-line bg-card px-5 pt-[7px]"
      style={{ paddingBottom: Math.max(insets.bottom - 12, 8) }}
    >
      {state.routes.map((route, index) => {
        const item = TAB_ITEMS[route.name];
        if (!item) return null;
        const focused = state.index === index;
        const onPress = () => {
          const event = navigation.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
          if (!focused && !event.defaultPrevented) navigation.navigate(route.name as never);
        };
        return (
          <Pressable
            key={route.key}
            testID={`tab-${route.name}`}
            accessibilityRole="tab"
            accessibilityLabel={item.label}
            accessibilityState={{ selected: focused }}
            onPress={onPress}
            className="flex-1 items-center gap-0.5"
          >
            <View className={`h-8 w-14 items-center justify-center rounded-full ${focused ? 'bg-dark' : ''}`}>
              <Icon name={item.icon} tone={focused ? 'inverse' : 'soft'} size={24} scale={1.1} />
            </View>
            <AppText variant={focused ? 'smallStrong' : 'small'} tone={focused ? 'dark' : 'soft'} numberOfLines={1}>
              {item.label}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
};
