import { useCallback, useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { useNavigation, useRouter } from 'expo-router';
import type { Href } from 'expo-router';
import { Screen } from '@/components/layout/Screen';
import { AppText, Button, LinkText, LoadingState, StatusBanner, TextField } from '@/components/ui';
import { CarSummaryCard } from '@/features/cars';
import { useAsync } from '@/hooks/useAsync';
import { api } from '@/utils/api';
import { formatKr } from '@/utils/format';
import { useAuthStore } from '@/store/useAuthStore';
import { isEmail, toFormError } from '../utils/errors';
import { goBackOr, previousScreenIs } from '../utils/navigation';
import { sanitizeNext } from '../utils/sanitizeNext';

export type AuthMode = 'login' | 'register' | 'forgot' | 'reset';

export const AUTH_MODES: ReadonlyArray<AuthMode> = ['login', 'register', 'forgot', 'reset'];
export const MIN_PASSWORD_LENGTH = 8;

export interface LoginRegisterFormProps {
  /** Present when logging in as step 2 of booking a car. */
  carId?: string;
  /** Where to go afterwards. Only internal paths are honoured. */
  next?: string;
  mode?: AuthMode;
}

type Errors = Record<string, string>;

const TITLES: Record<AuthMode, string> = {
  login: 'Log in',
  register: 'Create account',
  forgot: 'Forgot password',
  reset: 'Reset password',
};

const SUBMIT: Record<AuthMode, string> = {
  login: 'Log in',
  register: 'Create account',
  forgot: 'Send code',
  reset: 'Reset password',
};

export const RESET_NOTICE =
  "There is no email service in this demo, so no email is sent. The 6-digit code appears in the development server's log.";

/** The car being booked (step 2). Failing to load it never blocks logging in. */
const CarBanner = ({ carId }: { carId: string }) => {
  const car = useAsync(() => api.getCar(carId), [carId]);
  if (!car.data) return null;
  return (
    <View className="pb-16">
      <CarSummaryCard car={car.data} subtitle={`${formatKr(car.data.pricePerDay)} per day`} layout="stacked" size="md" />
    </View>
  );
};

/** Login, register, forgot and reset password on one screen. */
export const LoginRegisterForm = ({ carId, next, mode: initialMode = 'login' }: LoginRegisterFormProps) => {
  const router = useRouter();
  const navigation = useNavigation();
  const status = useAuthStore((s) => s.status);
  const login = useAuthStore((s) => s.login);
  const register = useAuthStore((s) => s.register);

  const [mode, setMode] = useState<AuthMode>(AUTH_MODES.includes(initialMode) ? initialMode : 'login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ tone: 'success' | 'warning'; title: string; message?: string } | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const busy = useRef(false);
  const done = useRef(false);

  const finish = useCallback(() => {
    if (done.current) return;
    done.current = true;
    const safe = sanitizeNext(next);
    const target = safe ?? (carId ? `/home/booking-details?carId=${encodeURIComponent(carId)}` : null);
    // Opened from the target itself (Profile, Rewards, a booking screen): pop back to it rather than stacking a copy.
    if (!carId && safe && router.canGoBack() && previousScreenIs(navigation.getState(), safe)) router.back();
    else if (target) router.replace(target as Href);
    else goBackOr(router, '/');
  }, [next, carId, router, navigation]);

  // Already signed in (deep link, or the store finished signing in): carry on without showing the form.
  useEffect(() => {
    if (status === 'signedIn') {
      // Never keep what was typed once the session exists.
      setPassword('');
      setCode('');
      finish();
    } else {
      done.current = false;
    }
  }, [status, finish]);

  const switchMode = (target: AuthMode, keepNotice = false) => {
    setMode(target);
    setErrors({});
    setFormError(null);
    setPassword('');
    setCode('');
    if (!keepNotice) setNotice(null);
  };

  const validate = (): Errors => {
    const found: Errors = {};
    if (mode === 'register' && !name.trim()) found.name = 'Enter your name.';
    if (!email.trim()) found.email = 'Enter your email.';
    else if (!isEmail(email)) found.email = 'Enter a valid email address.';
    if (mode === 'login' && !password) found.password = 'Enter your password.';
    if ((mode === 'register' || mode === 'reset') && password.length < MIN_PASSWORD_LENGTH) {
      found.password = `Use at least ${MIN_PASSWORD_LENGTH} characters.`;
    }
    if (mode === 'reset' && !/^\d{6}$/.test(code.trim())) found.code = 'Enter the 6-digit code.';
    return found;
  };

  const submit = async () => {
    if (busy.current) return;
    const found = validate();
    setErrors(found);
    setFormError(null);
    if (Object.keys(found).length) return;

    busy.current = true;
    setSubmitting(true);
    try {
      if (mode === 'login') {
        await login(email, password);
        setPassword('');
        finish();
      } else if (mode === 'register') {
        await register(name, email, password);
        setPassword('');
        finish();
      } else if (mode === 'forgot') {
        await api.forgotPassword({ email: email.trim() });
        switchMode('reset');
        setNotice({ tone: 'warning', title: 'Check the server log', message: RESET_NOTICE });
      } else {
        await api.resetPassword({ email: email.trim(), code: code.trim(), password });
        switchMode('login');
        setNotice({ tone: 'success', title: 'Password changed', message: 'Log in with your new password.' });
      }
    } catch (e) {
      const err = toFormError(e);
      const fields: Errors = { ...err.fields };
      if (err.code === 'EMAIL_TAKEN') fields.email = 'That email already has an account. Try logging in.';
      setErrors(fields);
      // Field messages sit under the fields; everything else gets the banner.
      setFormError(err.code === 'VALIDATION_ERROR' && Object.keys(fields).length ? null : err.message);
    } finally {
      busy.current = false;
      setSubmitting(false);
    }
  };

  // A signed-in user never sees the form: they are on their way to the target.
  if (status === 'signedIn') {
    return (
      <Screen testID="login-register-redirect" title="Logged in" scroll={false}>
        <LoadingState label="Logging in" />
      </Screen>
    );
  }

  const title = mode === 'login' && carId ? 'Log in to book' : TITLES[mode];

  return (
    <Screen
      testID="login-register"
      title={title}
      step={carId ? { current: 2 } : undefined}
      contentClassName="gap-3 pb-2"
      footer={
        <View className="flex-row gap-3">
          <Button
            title="Back"
            variant="outline"
            iconLeft="chevron-left"
            className="min-w-[100px]"
            onPress={() => (mode === 'login' || mode === 'register' ? goBackOr(router, '/') : switchMode('login'))}
          />
          <Button title={SUBMIT[mode]} loading={submitting} onPress={submit} className="flex-1" />
        </View>
      }
    >
      {carId ? <CarBanner carId={carId} /> : null}

      {notice ? <StatusBanner tone={notice.tone} title={notice.title} message={notice.message} /> : null}
      {formError ? <StatusBanner tone="danger" title={mode === 'login' ? 'Could not log in' : mode === 'register' ? 'Could not create account' : 'Could not continue'} message={formError} /> : null}

      {mode === 'forgot' ? (
        <AppText tone="soft">Enter the email for your account and we will create a 6-digit code.</AppText>
      ) : null}

      {mode === 'register' ? (
        <TextField
          label="Name"
          value={name}
          onChangeText={setName}
          error={errors.name}
          autoComplete="name"
          textContentType="name"
          autoCapitalize="words"
          returnKeyType="next"
        />
      ) : null}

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
          returnKeyType={mode === 'forgot' ? 'send' : 'next'}
          onSubmitEditing={mode === 'forgot' ? submit : undefined}
        />

      {mode === 'reset' ? (
        <TextField
          label="6-digit code"
          value={code}
          onChangeText={(v) => setCode(v.replace(/\D/g, '').slice(0, 6))}
          error={errors.code}
          keyboardType="number-pad"
          maxLength={6}
          autoComplete="one-time-code"
          textContentType="oneTimeCode"
        />
      ) : null}

      {mode !== 'forgot' ? (
        <View className="gap-2">
          <TextField
            label={mode === 'reset' ? 'New password' : 'Password'}
            value={password}
            onChangeText={setPassword}
            error={errors.password ?? errors.currentPassword}
            passwordToggle
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
            textContentType={mode === 'login' ? 'password' : 'newPassword'}
            returnKeyType="go"
            onSubmitEditing={submit}
          />
          {mode === 'register' || mode === 'reset' ? (
            <AppText variant="small" tone="soft">
              At least {MIN_PASSWORD_LENGTH} characters.
            </AppText>
          ) : null}
        </View>
      ) : null}

      {mode === 'login' ? (
        <View className="flex-row items-center justify-between">
          <LinkText onPress={() => switchMode('forgot')}>Forgot password?</LinkText>
          <LinkText onPress={() => switchMode('register')}>Create account</LinkText>
        </View>
      ) : null}
      {mode === 'register' ? (
        <View className="items-start">
          <LinkText onPress={() => switchMode('login')}>I already have an account</LinkText>
        </View>
      ) : null}
      {mode === 'forgot' ? (
        <View className="items-start">
          <LinkText onPress={() => switchMode('reset', true)}>I already have a code</LinkText>
        </View>
      ) : null}
    </Screen>
  );
};
