import { useEffect, useRef, useState } from 'react';
import { Linking, View } from 'react-native';
import { Screen } from '@/components/layout/Screen';
import { AppText, Button, Card, Icon, LinkText, StatusBanner, TextField } from '@/components/ui';
import { isEmail, toFormError } from '@/features/auth';
import { useBookingStore } from '@/features/booking';
import { api } from '@/utils/api';
import { useAuthStore } from '@/store/useAuthStore';
import { MESSAGE_MAX_LENGTH, OPENING_HOURS, SUPPORT_PHONE } from '../constants';

type Errors = Record<string, string>;

export const telUrl = (phone: string): string => `tel:${phone.replace(/[^+\d]/g, '')}`;

/** Support tab: contact form (prefilled from the account and active booking), opening hours and roadside help. */
export const SupportForm = () => {
  const user = useAuthStore((s) => s.user);
  const bookingNumber = useBookingStore((s) => s.current?.number);

  const [message, setMessage] = useState('');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [booking, setBooking] = useState('');
  const touched = useRef({ name: false, email: false, booking: false });
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [sending, setSending] = useState(false);
  const [callError, setCallError] = useState<string | null>(null);

  // A different person (or nobody) is using the app: nothing typed by the previous one may stay.
  const userId = user?.id ?? null;
  const owner = useRef(userId);
  /** Bumped when the person changes: an answer to a request of an earlier person is dropped. */
  const generation = useRef(0);
  useEffect(() => {
    if (owner.current === userId) return;
    owner.current = userId;
    generation.current += 1;
    setSending(false);
    touched.current = { name: false, email: false, booking: false };
    setMessage('');
    setName('');
    setEmail('');
    setBooking('');
    setErrors({});
    setFormError(null);
    setSent(false);
    setCallError(null);
  }, [userId]);

  // Prefill, but never overwrite what the person has typed.
  useEffect(() => {
    if (user && !touched.current.name) setName(user.name);
    if (user && !touched.current.email) setEmail(user.email);
  }, [user]);
  useEffect(() => {
    if (bookingNumber && !touched.current.booking) setBooking(bookingNumber);
  }, [bookingNumber]);

  const edit = (field: 'name' | 'email' | 'booking', set: (v: string) => void) => (v: string) => {
    touched.current[field] = true;
    setSent(false);
    set(v);
  };

  const send = async () => {
    if (sending) return;
    const found: Errors = {};
    if (!message.trim()) found.message = 'Write a message so we know how to help.';
    if (!name.trim()) found.name = 'Enter your name.';
    if (!email.trim()) found.email = 'Enter your email.';
    else if (!isEmail(email)) found.email = 'Enter a valid email.';
    setErrors(found);
    setFormError(null);
    setSent(false);
    if (Object.keys(found).length) return;

    const ticket = generation.current;
    setSending(true);
    try {
      await api.sendSupportMessage({
        message: message.trim(),
        name: name.trim(),
        email: email.trim(),
        ...(booking.trim() ? { bookingNumber: booking.trim() } : {}),
      });
      if (ticket !== generation.current) return;
      setMessage('');
      setSent(true);
    } catch (e) {
      if (ticket !== generation.current) return;
      const err = toFormError(e);
      setErrors(err.fields);
      setFormError(Object.keys(err.fields).length ? null : err.message);
    } finally {
      if (ticket === generation.current) setSending(false);
    }
  };

  const callNow = async () => {
    setCallError(null);
    try {
      await Linking.openURL(telUrl(SUPPORT_PHONE));
    } catch {
      setCallError(`This device can't place calls. Dial ${SUPPORT_PHONE}.`);
    }
  };

  return (
    <Screen
      title="Support"
      testID="support-screen"
      footer={
        <Card testID="support-hours" padded={false} className="px-4 py-3">
          <View className="flex-row gap-4">
            <View className="flex-1">
              <AppText variant="subheading">Open hours</AppText>
              {OPENING_HOURS.map((row) => (
                <View key={row.days}>
                  <AppText tone="soft">{row.days}</AppText>
                  <AppText>{row.hours}</AppText>
                </View>
              ))}
            </View>
            <View className="flex-1">
              <AppText variant="subheading">Roadside help</AppText>
              <AppText>Day and night</AppText>
              <View className="flex-row items-center">
                <LinkText icon="phone" onPress={callNow} accessibilityLabel={`Call now, ${SUPPORT_PHONE}`}>
                  Call now
                </LinkText>
              </View>
            </View>
          </View>
          {callError ? (
            <AppText variant="small" tone="negative" accessibilityRole="alert">
              {callError}
            </AppText>
          ) : null}
        </Card>
      }
    >
      {sent ? <StatusBanner tone="success" title="Message sent" message="Thank you. We will answer by email." /> : null}
      {formError ? <StatusBanner tone="danger" title="Message not sent" message={formError} /> : null}

      <TextField
        label="How can we help?"
        multiline
        placeholder="Write your message"
        value={message}
        onChangeText={(v) => {
          setSent(false);
          setMessage(v);
        }}
        maxLength={MESSAGE_MAX_LENGTH}
        error={errors.message}
      />
      <View className="flex-row gap-4">
        <TextField
          className="min-w-0 flex-1"
          dense
          label="Name"
          value={name}
          onChangeText={edit('name', setName)}
          error={errors.name}
          autoComplete="name"
          textContentType="name"
          autoCapitalize="words"
        />
        <TextField
          className="min-w-0 flex-1"
          dense
          label="Email"
          value={email}
          onChangeText={edit('email', setEmail)}
          error={errors.email}
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="email"
          textContentType="emailAddress"
        />
      </View>
      <TextField
        label="Booking number"
        value={booking}
        onChangeText={edit('booking', setBooking)}
        error={errors.bookingNumber}
        autoCapitalize="characters"
        autoCorrect={false}
        returnKeyType="send"
        onSubmitEditing={send}
      />
      <Button title="Send message" loading={sending} onPress={send} />
    </Screen>
  );
};
