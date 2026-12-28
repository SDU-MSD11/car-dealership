import { useState } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import type { Href } from 'expo-router';
import { Screen } from '@/components/layout/Screen';
import { AppText, Button, Card, EmptyState, InfoList, ListRow, StatusBanner } from '@/components/ui';
import { loginHref, toFormError } from '@/features/auth';
import { api } from '@/utils/api';
import { getInitials } from '@/utils/format';
import { useAuthStore } from '@/store/useAuthStore';
import { ConfirmSheet } from './ConfirmSheet';

const NEXT = '/profile';

/** Profile tab: account summary when signed in, log in / create account when not. */
export const ProfileView = () => {
  const router = useRouter();
  const status = useAuthStore((s) => s.status);
  const user = useAuthStore((s) => s.user);
  const setUser = useAuthStore((s) => s.setUser);
  const logout = useAuthStore((s) => s.logout);
  const [confirming, setConfirming] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [retrying, setRetrying] = useState(false);
  const [retryError, setRetryError] = useState<string | null>(null);

  const go = (href: string) => router.push(href as Href);

  const doLogout = async () => {
    if (loggingOut) return;
    setLoggingOut(true);
    try {
      await logout();
    } finally {
      setLoggingOut(false);
      setConfirming(false);
    }
  };

  const retry = async () => {
    // The answer belongs to whoever held the session when it was asked for.
    const token = useAuthStore.getState().token;
    const same = () => useAuthStore.getState().token === token && useAuthStore.getState().status === 'signedIn';
    setRetrying(true);
    setRetryError(null);
    try {
      const me = await api.getMe();
      if (same()) setUser(me);
    } catch (e) {
      if (same()) setRetryError(toFormError(e).message);
    } finally {
      setRetrying(false);
    }
  };

  if (status === 'loading') {
    return <Screen title="Profile" testID="profile-screen" />;
  }

  if (status === 'signedOut') {
    return (
      <Screen
        title="Profile"
        testID="profile-screen"
        footer={
          <Card variant="raised" padded={false}>
            <ListRow icon="sliders" title="Settings" onPress={() => go('/profile/settings')} divider={false} />
          </Card>
        }
      >
        <EmptyState
          icon="person"
          title="You are not logged in"
          message="Log in to book cars, collect rewards and manage your payment cards."
        />
        <Button title="Log in" onPress={() => go(loginHref('profile', { next: NEXT }))} />
        <Button title="Create account" variant="outline" onPress={() => go(loginHref('profile', { mode: 'register', next: NEXT }))} />
      </Screen>
    );
  }

  const unavailable = !user;
  const initials = user ? getInitials(user.name) : '?';

  return (
    <Screen
      title="Profile"
      testID="profile-screen"
      contentClassName="gap-4"
      footer={
        <Card variant="raised" padded={false}>
          <ListRow icon="gift" title="Rewards" onPress={() => go('/profile/rewards')} />
          <ListRow icon="sliders" title="Settings" onPress={() => go('/profile/settings')} />
          <ListRow icon="logout" title="Log out" onPress={() => setConfirming(true)} divider={false} />
        </Card>
      }
    >
      <View className="items-center gap-2 pt-1">
        <View
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          className="h-24 w-24 items-center justify-center rounded-full bg-tint"
        >
          <AppText variant="display" tone="dark">
            {initials}
          </AppText>
        </View>
        <AppText variant="heading" accessibilityRole="header">
          {user?.name ?? 'Your account'}
        </AppText>
      </View>

      {unavailable ? (
        <StatusBanner tone="warning" title="Details unavailable" message={retryError ?? "We can't load your details right now. You are still logged in."}>
          <View className="mt-3">
            <Button title="Try again" variant="outline" loading={retrying} onPress={retry} />
          </View>
        </StatusBanner>
      ) : (
        <>
          <Card padded={false} className="px-4 py-2">
            <InfoList
              rows={[
                { label: 'Email', value: user.email },
                { label: 'Phone', value: user.phone || 'Not added' },
                {
                  label: 'Driving licence',
                  value: user.licenceValidUntil ? `Valid until ${user.licenceValidUntil}` : 'Not added',
                },
              ]}
            />
          </Card>
          <Button title="Edit profile" onPress={() => go('/profile/edit')} />
        </>
      )}

      <ConfirmSheet
        visible={confirming}
        title="Log out?"
        message="You will need to log in again to book a car."
        confirmLabel="Log out"
        loading={loggingOut}
        onConfirm={doLogout}
        onCancel={() => setConfirming(false)}
      />
    </Screen>
  );
};
