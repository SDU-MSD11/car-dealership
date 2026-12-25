import { Stack } from 'expo-router';

/** The Home tab always has the car list below any sub screen (also after a deep link into the group). */
export const unstable_settings = {
  anchor: 'index',
  initialRouteName: 'index',
};

const HomeLayout = () => {
  return <Stack screenOptions={{ headerShown: false }} />;
};

export default HomeLayout;
