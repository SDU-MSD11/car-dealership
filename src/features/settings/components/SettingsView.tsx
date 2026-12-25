import { useState } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import type { Href } from 'expo-router';
import { Screen } from '@/components/layout/Screen';
import { Accordion, AppText, Button, Checkbox, LinkText, SegmentSlider, Toggle } from '@/components/ui';
import { goBackOr, loginHref } from '@/features/auth';
import { PaymentCardManager } from '@/features/payments';
import { useAuthStore } from '@/store/useAuthStore';
import { usePreferencesStore } from '@/store/usePreferencesStore';
import type { TextSize } from '@/utils/api';
import { DeleteAccountSheet } from './DeleteAccountSheet';

export const TEXT_SIZE_OPTIONS: ReadonlyArray<{ value: TextSize; label: string }> = [
  { value: 'normal', label: 'Normal' },
  { value: 'large', label: 'Large' },
  { value: 'extraLarge', label: 'Extra large' },
];

const Row = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <View className="min-h-[48px] flex-row items-center justify-between gap-3">
    <AppText className="shrink">{label}</AppText>
    {children}
  </View>
);

/** Settings: notifications, display, language, payment cards and privacy. Changes apply immediately. */
export const SettingsView = () => {
  const router = useRouter();
  const signedIn = useAuthStore((s) => s.status === 'signedIn');
  const settings = usePreferencesStore((s) => s.settings);
  const update = usePreferencesStore((s) => s.update);
  const [deleting, setDeleting] = useState(false);

  const textSizeLabel = TEXT_SIZE_OPTIONS.find((o) => o.value === settings.textSize)?.label ?? 'Normal';
  const login = () => router.push(loginHref('profile', { next: '/profile/settings' }) as Href);

  return (
    <Screen
      title="Settings"
      testID="settings-screen"
      contentClassName="gap-3"
      footer={<Button title="Back to Profile" variant="outline" iconLeft="chevron-left" onPress={() => goBackOr(router, '/profile')} />}
    >
      <Accordion title="Notifications" defaultOpen>
        <Row label="Return reminders">
          <Toggle label="Return reminders" value={settings.returnReminders} onValueChange={(v) => void update({ returnReminders: v })} />
        </Row>
        <Row label="Offers">
          <Toggle label="Offers" value={settings.offers} onValueChange={(v) => void update({ offers: v })} />
        </Row>
        {signedIn ? null : (
          <AppText variant="small" tone="soft" className="pb-2">
            Saved on this device. Log in to keep them on your account.
          </AppText>
        )}
      </Accordion>

      <Accordion title="Display" defaultOpen>
        <View className="min-h-[40px] flex-row items-center justify-between">
          <AppText>Text size</AppText>
          <AppText variant="bodyStrong">{textSizeLabel}</AppText>
        </View>
        <SegmentSlider
          className="-mt-1 mb-1.5"
          label="Text size"
          options={TEXT_SIZE_OPTIONS}
          value={settings.textSize}
          onChange={(v) => void update({ textSize: v })}
        />
        <Checkbox label="High contrast" value={settings.highContrast} onValueChange={(v) => void update({ highContrast: v })} />
      </Accordion>

      <Accordion title="Language">
        <View className="gap-1 py-2">
          <AppText variant="bodyStrong">English</AppText>
          <AppText variant="small" tone="soft">
            English is the only language available for now.
          </AppText>
        </View>
      </Accordion>

      <Accordion title="Payment cards">
        <View className="py-2">
          {signedIn ? (
            <PaymentCardManager />
          ) : (
            <View className="items-start gap-1">
              <AppText tone="soft">Log in to add and manage your payment cards.</AppText>
              <LinkText onPress={login}>Log in</LinkText>
            </View>
          )}
        </View>
      </Accordion>

      <Accordion title="Privacy">
        <View className="gap-3 py-2">
          <AppText>
            We store your name, email, phone number and licence year, your bookings and points, your settings, and the brand, last four digits and expiry of
            your cards.
          </AppText>
          <AppText>We never store full card numbers or security codes. Your password is stored only as a one-way hash.</AppText>
          <AppText>You can delete your account at any time. This removes your data from our servers.</AppText>
          {signedIn ? <Button title="Delete account" variant="outline" iconLeft="trash" onPress={() => setDeleting(true)} /> : null}
        </View>
      </Accordion>

      <DeleteAccountSheet
        visible={deleting}
        onClose={() => setDeleting(false)}
        onDeleted={() => {
          setDeleting(false);
          router.replace('/' as Href);
        }}
      />
    </Screen>
  );
};
