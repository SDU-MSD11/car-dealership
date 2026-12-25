import { Stack } from 'expo-router';

/** The Profile tab always has the profile below any sub screen (also after a deep link into the group). */
export const unstable_settings = {
  anchor: 'profile',
  initialRouteName: 'profile',
};

const ProfileLayout = () => {
  return <Stack screenOptions={{ headerShown: false }} />;
};

export default ProfileLayout;
