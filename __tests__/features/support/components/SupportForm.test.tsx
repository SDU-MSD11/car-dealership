import { act, fireEvent, render } from '@testing-library/react-native';
import { Linking } from 'react-native';
import { ApiError, api } from '@/utils/api';
import type { Booking, User } from '@/utils/api';
import { SUPPORT_PHONE, SupportForm, telUrl } from '@/features/support';
import { useBookingStore } from '@/features/booking';
import { useAuthStore } from '@/store/useAuthStore';

jest.mock('@/utils/api', () => {
  const actual = jest.requireActual('@/utils/api');
  return { ...actual, api: { sendSupportMessage: jest.fn() } };
});

const mocked = api as unknown as Record<string, jest.Mock>;
const user: User = { id: 'u1', name: 'Freja Holm', email: 'freja@example.com', phone: null, licenceValidUntil: 2031, points: 10 };
type Utils = ReturnType<typeof render>;
const send = async (u: Utils) => {
  await act(async () => {
    fireEvent.press(u.getByRole('button', { name: 'Send message' }));
  });
};

describe('SupportForm', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    useAuthStore.setState({ status: 'signedIn', token: 't', user });
    useBookingStore.setState({ current: { number: 'RK-20418' } as Booking });
  });

  it('prefills name, email and booking number', () => {
    const u = render(<SupportForm />);
    expect(u.getByLabelText('Name').props.value).toBe('Freja Holm');
    expect(u.getByLabelText('Email').props.value).toBe('freja@example.com');
    expect(u.getByLabelText('Booking number').props.value).toBe('RK-20418');
    expect(u.getByLabelText('How can we help?').props.value).toBe('');
  });

  it('leaves the fields empty when signed out with no booking', () => {
    useAuthStore.setState({ status: 'signedOut', token: null, user: null });
    useBookingStore.setState({ current: null });
    const u = render(<SupportForm />);
    expect(u.getByLabelText('Name').props.value).toBe('');
    expect(u.getByLabelText('Booking number').props.value).toBe('');
  });

  it('forgets the previous person\'s name, email, booking number and message after logout', async () => {
    const u = render(<SupportForm />);
    fireEvent.changeText(u.getByLabelText('How can we help?'), 'My secret problem');
    await act(async () => {
      useAuthStore.setState({ status: 'signedOut', token: null, user: null });
      useBookingStore.setState({ current: null });
    });
    expect(u.getByLabelText('Name').props.value).toBe('');
    expect(u.getByLabelText('Email').props.value).toBe('');
    expect(u.getByLabelText('Booking number').props.value).toBe('');
    expect(u.getByLabelText('How can we help?').props.value).toBe('');
  });

  it('prefills the next account instead of keeping the previous one, even after typing', async () => {
    const u = render(<SupportForm />);
    fireEvent.changeText(u.getByLabelText('Name'), 'Typed by Freja');
    await act(async () => {
      useAuthStore.setState({ status: 'signedOut', token: null, user: null });
      useBookingStore.setState({ current: null });
    });
    await act(async () => {
      useAuthStore.setState({ status: 'signedIn', token: 't2', user: { ...user, id: 'u2', name: 'Mads Lund', email: 'mads@example.com' } });
    });
    expect(u.getByLabelText('Name').props.value).toBe('Mads Lund');
    expect(u.getByLabelText('Email').props.value).toBe('mads@example.com');
    expect(u.getByLabelText('Booking number').props.value).toBe('');
  });

  it('shows the opening hours and roadside help', () => {
    const u = render(<SupportForm />);
    expect(u.getByText('Open hours')).toBeTruthy();
    expect(u.getByText('Mon to Fri')).toBeTruthy();
    expect(u.getByText('08:00 to 20:00')).toBeTruthy();
    expect(u.getByText('Sat and Sun')).toBeTruthy();
    expect(u.getByText('10:00 to 16:00')).toBeTruthy();
    expect(u.getByText('Roadside help')).toBeTruthy();
    expect(u.getByText('Day and night')).toBeTruthy();
  });

  it('validates before sending', async () => {
    useAuthStore.setState({ status: 'signedOut', token: null, user: null });
    const u = render(<SupportForm />);
    await send(u);
    expect(u.getByText('Write a message so we know how to help.')).toBeTruthy();
    expect(u.getByText('Enter your name.')).toBeTruthy();
    expect(u.getByText('Enter your email.')).toBeTruthy();
    fireEvent.changeText(u.getByLabelText('Email'), 'nope');
    await send(u);
    expect(u.getByText('Enter a valid email.')).toBeTruthy();
    expect(mocked.sendSupportMessage).not.toHaveBeenCalled();
  });

  it('sends the message, shows success and clears the message', async () => {
    mocked.sendSupportMessage.mockResolvedValue('m1');
    const u = render(<SupportForm />);
    fireEvent.changeText(u.getByLabelText('How can we help?'), '  The key is stuck  ');
    await send(u);
    expect(mocked.sendSupportMessage).toHaveBeenCalledWith({
      message: 'The key is stuck',
      name: 'Freja Holm',
      email: 'freja@example.com',
      bookingNumber: 'RK-20418',
    });
    expect(await u.findByText('Message sent')).toBeTruthy();
    expect(u.getByLabelText('How can we help?').props.value).toBe('');
  });

  it('omits an empty booking number and keeps what was typed over prefilled values', async () => {
    mocked.sendSupportMessage.mockResolvedValue('m1');
    const u = render(<SupportForm />);
    fireEvent.changeText(u.getByLabelText('Booking number'), '');
    fireEvent.changeText(u.getByLabelText('Name'), 'Someone Else');
    fireEvent.changeText(u.getByLabelText('How can we help?'), 'Hello there');
    await send(u);
    expect(mocked.sendSupportMessage).toHaveBeenCalledWith({ message: 'Hello there', name: 'Someone Else', email: 'freja@example.com' });
  });

  it('shows an error and keeps the message when sending fails', async () => {
    mocked.sendSupportMessage.mockRejectedValue(new ApiError('NETWORK_ERROR', 'x'));
    const u = render(<SupportForm />);
    fireEvent.changeText(u.getByLabelText('How can we help?'), 'Hello there');
    await send(u);
    expect(await u.findByText('Message not sent')).toBeTruthy();
    expect(u.getByText(/can't reach the server/i)).toBeTruthy();
    expect(u.getByLabelText('How can we help?').props.value).toBe('Hello there');
  });

  describe('an answer arriving after the person changed', () => {
    const deferred = () => {
      let resolve!: (v: string) => void;
      let reject!: (e: unknown) => void;
      const promise = new Promise<string>((res, rej) => {
        resolve = res;
        reject = rej;
      });
      return { promise, resolve, reject };
    };
    const other: User = { ...user, id: 'u2', name: 'Other Person', email: 'other@example.com' };

    it('does not clear or banner the new user\'s form after a success, and releases the send button', async () => {
      const d = deferred();
      mocked.sendSupportMessage.mockReturnValueOnce(d.promise);
      const u = render(<SupportForm />);
      fireEvent.changeText(u.getByLabelText('How can we help?'), 'First message');
      await send(u);
      await act(async () => {
        useAuthStore.setState({ user: other });
      });
      fireEvent.changeText(u.getByLabelText('How can we help?'), 'Typed by the next person');
      await act(async () => {
        d.resolve('m1');
      });
      expect(u.queryByText('Message sent')).toBeNull();
      expect(u.getByLabelText('How can we help?').props.value).toBe('Typed by the next person');
      // sending was reset, so the next person can send straight away
      mocked.sendSupportMessage.mockResolvedValueOnce('m2');
      await send(u);
      expect(mocked.sendSupportMessage).toHaveBeenCalledTimes(2);
      expect(mocked.sendSupportMessage).toHaveBeenLastCalledWith(expect.objectContaining({ message: 'Typed by the next person', name: 'Other Person' }));
    });

    it('does not show the old user\'s error to the new user', async () => {
      const d = deferred();
      mocked.sendSupportMessage.mockReturnValueOnce(d.promise);
      const u = render(<SupportForm />);
      fireEvent.changeText(u.getByLabelText('How can we help?'), 'First message');
      await send(u);
      await act(async () => {
        useAuthStore.setState({ user: other });
      });
      await act(async () => {
        d.reject(new ApiError('NETWORK_ERROR', 'x'));
      });
      expect(u.queryByText('Message not sent')).toBeNull();
    });

    it('lets the new user\'s own request finish normally while the old one is still pending', async () => {
      const old = deferred();
      const mine = deferred();
      mocked.sendSupportMessage.mockReturnValueOnce(old.promise).mockReturnValueOnce(mine.promise);
      const u = render(<SupportForm />);
      fireEvent.changeText(u.getByLabelText('How can we help?'), 'First message');
      await send(u);
      await act(async () => {
        useAuthStore.setState({ user: other });
      });
      fireEvent.changeText(u.getByLabelText('How can we help?'), 'Mine');
      await send(u);
      await act(async () => {
        old.resolve('m1');
      });
      expect(u.getByLabelText('How can we help?').props.value).toBe('Mine');
      await act(async () => {
        mine.resolve('m2');
      });
      expect(await u.findByText('Message sent')).toBeTruthy();
    });
  });

  it('shows server field errors under the fields', async () => {
    mocked.sendSupportMessage.mockRejectedValue(new ApiError('VALIDATION_ERROR', 'x', 400, { bookingNumber: 'Unknown booking number' }));
    const u = render(<SupportForm />);
    fireEvent.changeText(u.getByLabelText('How can we help?'), 'Hello there');
    await send(u);
    expect(await u.findByText('Unknown booking number')).toBeTruthy();
  });

  it('calls the roadside number through a tel: link', async () => {
    const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(true);
    const u = render(<SupportForm />);
    await act(async () => {
      fireEvent.press(u.getByRole('link', { name: `Call now, ${SUPPORT_PHONE}` }));
    });
    expect(open).toHaveBeenCalledWith(telUrl(SUPPORT_PHONE));
    expect(telUrl(SUPPORT_PHONE)).toBe('tel:+4500000000');
    open.mockRestore();
  });

  it('shows the number when the device cannot place calls', async () => {
    const open = jest.spyOn(Linking, 'openURL').mockRejectedValue(new Error('no'));
    const u = render(<SupportForm />);
    await act(async () => {
      fireEvent.press(u.getByRole('link', { name: `Call now, ${SUPPORT_PHONE}` }));
    });
    expect(await u.findByText(/can't place calls/)).toBeTruthy();
    open.mockRestore();
  });
});
