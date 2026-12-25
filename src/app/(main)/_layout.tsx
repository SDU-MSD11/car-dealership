import { Tabs } from 'expo-router';
import { TabBar } from '@/components/layout/TabBar';
import type { TabBarProps } from '@/components/layout/TabBar';

const renderTabBar = (props: TabBarProps) => <TabBar {...props} />;

/** Four tabs with the custom bar, visible on every screen. No native headers. */
const MainLayout = () => {
  return (
    <Tabs tabBar={renderTabBar} screenOptions={{ headerShown: false }}>
      <Tabs.Screen name="(home)" options={{ title: 'Home' }} />
      <Tabs.Screen name="(booking)" options={{ title: 'Booking' }} />
      <Tabs.Screen name="(profile)" options={{ title: 'Profile' }} />
      <Tabs.Screen name="support" options={{ title: 'Support' }} />
    </Tabs>
  );
};

export default MainLayout;
