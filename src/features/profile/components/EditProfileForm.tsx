import { useState } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import type { Href } from 'expo-router';
import { Screen } from '@/components/layout/Screen';
import { AppText, Button, EmptyState, StatusBanner, TextField } from '@/components/ui';
import { goBackOr, isEmail, loginHref, toFormError } from '@/features/auth';
import { api } from '@/utils/api';
import type { UpdateMeInput, User } from '@/utils/api';
import { useAuthStore } from '@/store/useAuthStore';

type Errors = Record<string, string>;

const MIN_YEAR = 2000;
const MAX_YEAR = 2100;
const sameEmail = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

const EditProfileFields = ({ user }: { user: User }) => {
  const router = useRouter();
  const setUser = useAuthStore((s) => s.setUser);
  const [name, setName] = useState(user.name);
  const [email, setEmail] = useState(user.email);
  const [phone, setPhone] = useState(user.phone ?? '');
  const [year, setYear] = useState(user.licenceValidUntil ? String(user.licenceValidUntil) : '');
  const [currentPassword, setCurrentPassword] = useState('');
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const emailChanged = !sameEmail(email, user.email);

  const validate = (): Errors => {
    const found: Errors = {};
    if (!name.trim()) found.name = 'Enter your name.';
    if (!isEmail(email)) found.email = 'Enter a valid email address.';
    if (year.trim()) {
      const n = Number(year);
      if (!/^\d{4}$/.test(year.trim()) || n < MIN_YEAR || n > MAX_YEAR) found.licenceValidUntil = `Enter a year between ${MIN_YEAR} and ${MAX_YEAR}.`;
    }
    if (emailChanged && !currentPassword) found.currentPassword = 'Enter your current password to change your email.';
    return found;
  };

  const save = async () => {
    if (saving) return;
    const found = validate();
    setErrors(found);
    setFormError(null);
    if (Object.keys(found).length) return;

    const input: UpdateMeInput = {
      name: name.trim(),
      phone: phone.trim() || null,
      licenceValidUntil: year.trim() ? Number(year) : null,
    };
    if (emailChanged) {
      input.email = email.trim();
      input.currentPassword = currentPassword;
    }
    setSaving(true);
    try {
      setUser(await api.updateMe(input));
      goBackOr(router, '/profile');
    } catch (e) {
      const err = toFormError(e);
      const fields: Errors = { ...err.fields };
      if (err.code === 'EMAIL_TAKEN') fields.email = 'That email already has an account.';
      if (err.code === 'INVALID_CREDENTIALS') fields.currentPassword = 'That password is not correct.';
      setErrors(fields);
      setFormError(Object.keys(fields).length ? null : err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Screen
      title="Edit profile"
      testID="edit-profile"
      footer={
        <View className="flex-row gap-3">
          <Button title="Cancel" variant="outline" className="min-w-[100px]" onPress={() => goBackOr(router, '/profile')} disabled={saving} />
          <Button title="Save changes" className="flex-1" loading={saving} onPress={save} />
        </View>
      }
    >
      {formError ? <StatusBanner tone="danger" title="Could not save" message={formError} /> : null}
      <TextField
        label="Name"
        value={name}
        onChangeText={setName}
        error={errors.name}
        autoComplete="name"
        textContentType="name"
        autoCapitalize="words"
      />
      <TextField
        label="Email"
        value={email}
        onChangeText={setEmail}
        error={errors.email}
        keyboardType="email-address"
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="email"
        textContentType="emailAddress"
      />
      {emailChanged ? (
        <View className="gap-2">
          <TextField
            label="Current password"
            value={currentPassword}
            onChangeText={setCurrentPassword}
            error={errors.currentPassword}
            passwordToggle
            autoCapitalize="none"
            autoComplete="current-password"
            textContentType="password"
          />
          <AppText variant="small" tone="soft">
            We ask for your password when the email changes. You will stay logged in on this device only.
          </AppText>
        </View>
      ) : null}
      <TextField
        label="Phone"
        value={phone}
        onChangeText={setPhone}
        error={errors.phone}
        keyboardType="phone-pad"
        autoComplete="tel"
        textContentType="telephoneNumber"
      />
      <TextField
        label="Driving licence valid until (year)"
        value={year}
        onChangeText={(v) => setYear(v.replace(/\D/g, '').slice(0, 4))}
        error={errors.licenceValidUntil}
        keyboardType="number-pad"
        maxLength={4}
        placeholder="2031"
        returnKeyType="done"
        onSubmitEditing={save}
      />
    </Screen>
  );
};

/** Edit name, email (needs the current password when changed), phone and licence year. */
export const EditProfileForm = () => {
  const router = useRouter();
  const status = useAuthStore((s) => s.status);
  const user = useAuthStore((s) => s.user);

  if (status === 'signedOut') {
    return (
      <Screen title="Edit profile" testID="edit-profile">
        <EmptyState
          icon="person"
          title="You are not logged in"
          message="Log in to edit your profile."
          action={{ label: 'Log in', onPress: () => router.push(loginHref('profile', { next: '/profile/edit' }) as Href) }}
        />
      </Screen>
    );
  }
  if (!user) {
    return (
      <Screen title="Edit profile" testID="edit-profile">
        <StatusBanner tone="warning" title="Details unavailable" message="We can't load your details right now. Go back and try again." />
        <Button title="Back to Profile" variant="outline" iconLeft="chevron-left" onPress={() => goBackOr(router, '/profile')} />
      </Screen>
    );
  }
  return <EditProfileFields key={user.id} user={user} />;
};
