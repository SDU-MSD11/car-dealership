import { ApiError, api } from '@/utils/api';
import type { Booking } from '@/utils/api';
import { EMPTY_DRAFT, useBookingStore } from '@/features/booking';
import { BookingOutcomeUnknownError } from '@/features/booking/utils/errors';
import { useAuthStore } from '@/store/useAuthStore';

jest.mock('@/utils/api', () => {
  const actual = jest.requireActual('@/utils/api');
  return { ...actual, api: { getCurrentBooking: jest.fn(), getBooking: jest.fn(), createBooking: jest.fn(), returnBooking: jest.fn() } };
});

const mocked = api as unknown as Record<'getCurrentBooking' | 'getBooking' | 'createBooking' | 'returnBooking', jest.Mock>;
const booking = { id: 'b1', number: 'RK-20418' } as Booking;
const fullDraft = { carId: '1', pickupAt: 'a', returnAt: 'b', dropoffZoneId: 'z', cardId: 'c' };

describe('useBookingStore', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    useBookingStore.getState().clear();
    useAuthStore.setState({ status: 'signedOut', token: null, user: null });
  });

  it('loads the current booking', async () => {
    mocked.getCurrentBooking.mockResolvedValue(booking);
    await expect(useBookingStore.getState().loadCurrent()).resolves.toBe(booking);
    expect(useBookingStore.getState()).toMatchObject({ current: booking, status: 'ready', error: null });
  });

  it('records load errors and rethrows', async () => {
    mocked.getCurrentBooking.mockRejectedValue(new ApiError('NETWORK_ERROR', 'offline'));
    await expect(useBookingStore.getState().loadCurrent()).rejects.toMatchObject({ code: 'NETWORK_ERROR' });
    expect(useBookingStore.getState()).toMatchObject({ status: 'error', error: 'offline' });

    mocked.getCurrentBooking.mockRejectedValue('weird');
    await expect(useBookingStore.getState().loadCurrent()).rejects.toBe('weird');
    expect(useBookingStore.getState().error).toBe('Something went wrong');
  });

  it('merges and resets the draft', () => {
    useBookingStore.getState().setDraft({ carId: '1' });
    useBookingStore.getState().setDraft({ cardId: 'c' });
    expect(useBookingStore.getState().draft).toEqual({ ...EMPTY_DRAFT, carId: '1', cardId: 'c' });
    useBookingStore.getState().resetDraft();
    expect(useBookingStore.getState().draft).toEqual(EMPTY_DRAFT);
  });

  describe('startDraft', () => {
    const hours = (h: number) => new Date(Date.now() + h * 3600_000).toISOString();

    it('resets the whole draft when the car is a different one', () => {
      useBookingStore.getState().setDraft({ ...fullDraft, pickupAt: hours(2), returnAt: hours(30) });
      useBookingStore.getState().startDraft('2');
      expect(useBookingStore.getState().draft).toEqual({ ...EMPTY_DRAFT, carId: '2' });
    });

    it('keeps the draft for the same car', () => {
      const draft = { ...fullDraft, pickupAt: hours(2), returnAt: hours(30) };
      useBookingStore.getState().setDraft(draft);
      useBookingStore.getState().startDraft('1');
      expect(useBookingStore.getState().draft).toEqual(draft);
    });

    it('drops the dates when the pickup is more than 1 hour in the past, keeping the rest', () => {
      useBookingStore.getState().setDraft({ ...fullDraft, pickupAt: hours(-1.5), returnAt: hours(20) });
      useBookingStore.getState().startDraft('1');
      expect(useBookingStore.getState().draft).toEqual({ ...fullDraft, pickupAt: null, returnAt: null });
    });

    it('keeps a pickup that is less than 1 hour in the past', () => {
      const draft = { ...fullDraft, pickupAt: hours(-0.5), returnAt: hours(20) };
      useBookingStore.getState().setDraft(draft);
      useBookingStore.getState().startDraft('1');
      expect(useBookingStore.getState().draft).toEqual(draft);
    });

    it('starts from an empty draft with only the car id', () => {
      useBookingStore.getState().startDraft('9');
      expect(useBookingStore.getState().draft).toEqual({ ...EMPTY_DRAFT, carId: '9' });
    });
  });

  it('refuses to create from an incomplete draft', async () => {
    useBookingStore.getState().setDraft({ carId: '1' });
    await expect(useBookingStore.getState().create()).rejects.toThrow('incomplete');
    expect(mocked.createBooking).not.toHaveBeenCalled();
  });

  it('creates a booking from the draft and clears it', async () => {
    useBookingStore.getState().setDraft(fullDraft);
    mocked.createBooking.mockResolvedValue(booking);
    await expect(useBookingStore.getState().create()).resolves.toBe(booking);
    expect(mocked.createBooking).toHaveBeenCalledWith(fullDraft);
    expect(useBookingStore.getState()).toMatchObject({ current: booking, draft: EMPTY_DRAFT });
  });

  it('keeps the draft when payment is declined', async () => {
    useBookingStore.getState().setDraft(fullDraft);
    mocked.createBooking.mockRejectedValue(new ApiError('CARD_DECLINED', 'Declined', 402));
    await expect(useBookingStore.getState().create()).rejects.toMatchObject({ code: 'CARD_DECLINED' });
    expect(useBookingStore.getState().draft).toEqual(fullDraft);
    expect(useBookingStore.getState().current).toBeNull();
  });

  it('returns the current booking or a given id', async () => {
    useBookingStore.setState({ current: booking });
    mocked.returnBooking.mockResolvedValue({ ...booking, status: 'returned' });
    await expect(useBookingStore.getState().returnBooking()).resolves.toMatchObject({ status: 'returned' });
    expect(mocked.returnBooking).toHaveBeenCalledWith('b1');
    expect(useBookingStore.getState().current).toBeNull();
    expect(useBookingStore.getState().lastReturned).toMatchObject({ status: 'returned' });

    await useBookingStore.getState().returnBooking('other');
    expect(mocked.returnBooking).toHaveBeenLastCalledWith('other');
  });

  it('rejects returning when there is no booking', async () => {
    await expect(useBookingStore.getState().returnBooking()).rejects.toThrow('No booking');
  });

  it('clears everything on logout', () => {
    useAuthStore.setState({ status: 'signedIn', token: 't', user: null });
    useBookingStore.setState({ current: booking, lastReturned: booking, draft: fullDraft, status: 'ready' });
    useAuthStore.setState({ status: 'signedOut', token: null });
    expect(useBookingStore.getState()).toMatchObject({ current: null, lastReturned: null, status: 'idle', draft: EMPTY_DRAFT });
  });

  describe('a network error whose outcome is checked against the server', () => {
    const draft = { carId: '1', pickupAt: '2026-12-18T10:00:00.000Z', returnAt: '2026-12-20T18:00:00.000Z', dropoffZoneId: 'z', cardId: 'c' };
    const made = {
      id: 'new', status: 'active', car: { id: '1' }, dropoffZone: { id: 'z' },
      pickupAt: '2026-12-18T10:00:00Z', returnAt: '2026-12-20T18:00:00.000Z',
    } as unknown as Booking;
    const offline = () => new ApiError('NETWORK_ERROR', 'offline');

    beforeEach(() => useBookingStore.getState().setDraft(draft));

    it('continues as success when the server did create this booking', async () => {
      mocked.createBooking.mockRejectedValue(offline());
      mocked.getCurrentBooking.mockResolvedValue(made);
      await expect(useBookingStore.getState().create()).resolves.toBe(made);
      expect(useBookingStore.getState()).toMatchObject({ current: made, draft: EMPTY_DRAFT });
    });

    it('says it does not know when there is no booking yet (only a snapshot: the server may still commit)', async () => {
      mocked.createBooking.mockRejectedValue(offline());
      mocked.getCurrentBooking.mockResolvedValue(null);
      await expect(useBookingStore.getState().create()).rejects.toBeInstanceOf(BookingOutcomeUnknownError);
      expect(useBookingStore.getState().draft).toEqual(draft);
    });

    it.each([
      ['a 502', new ApiError('INTERNAL', 'bad gateway', 502)],
      ['a 500', new ApiError('INTERNAL', 'boom', 500)],
      ['an unreadable 2xx answer', new ApiError('BAD_RESPONSE', 'x', 201)],
    ])('checks the real state after %s too', async (_n, err) => {
      mocked.createBooking.mockRejectedValue(err);
      mocked.getCurrentBooking.mockResolvedValue(made);
      await expect(useBookingStore.getState().create()).resolves.toBe(made);
      expect(mocked.getCurrentBooking).toHaveBeenCalledTimes(1);
    });

    it('does not check anything for a 4xx refusal', async () => {
      mocked.createBooking.mockRejectedValue(new ApiError('CAR_UNAVAILABLE', 'x', 409));
      await expect(useBookingStore.getState().create()).rejects.toMatchObject({ code: 'CAR_UNAVAILABLE' });
      expect(mocked.getCurrentBooking).not.toHaveBeenCalled();
    });

    it('never runs the follow-up request when the session changed while the create was failing', async () => {
      useAuthStore.setState({ status: 'signedIn', token: 't1', user: { id: 'u1' } as never });
      let reject: (e: unknown) => void = () => undefined;
      mocked.createBooking.mockReturnValue(new Promise((_, r) => (reject = r)));
      const pending = useBookingStore.getState().create();
      useAuthStore.setState({ status: 'signedOut', token: null, user: null });
      reject(offline());
      await expect(pending).rejects.toMatchObject({ code: 'NETWORK_ERROR' });
      expect(mocked.getCurrentBooking).not.toHaveBeenCalled();
    });

    it('never runs the follow-up request of a return when the session changed', async () => {
      useAuthStore.setState({ status: 'signedIn', token: 't1', user: { id: 'u1' } as never });
      useBookingStore.setState({ current: made });
      let reject: (e: unknown) => void = () => undefined;
      mocked.returnBooking.mockReturnValue(new Promise((_, r) => (reject = r)));
      const pending = useBookingStore.getState().returnBooking();
      useAuthStore.setState({ status: 'signedOut', token: null, user: null });
      reject(offline());
      await expect(pending).rejects.toMatchObject({ code: 'NETWORK_ERROR' });
      expect(mocked.getBooking).not.toHaveBeenCalled();
    });

    it.each([
      ['a different car', { car: { id: '2' } }],
      ['other dates', { returnAt: '2026-12-21T18:00:00.000Z' }],
      ['another drop-off zone', { dropoffZone: { id: 'y' } }],
    ])('does not mistake an older booking (%s) for this attempt', async (_name, patch) => {
      mocked.createBooking.mockRejectedValue(offline());
      mocked.getCurrentBooking.mockResolvedValue({ ...made, ...patch });
      await expect(useBookingStore.getState().create()).rejects.toBeInstanceOf(BookingOutcomeUnknownError);
      expect(useBookingStore.getState().current).toBeNull();
    });

    it('does not mistake the booking that was already current before the attempt', async () => {
      useBookingStore.setState({ current: made });
      mocked.createBooking.mockRejectedValue(offline());
      mocked.getCurrentBooking.mockResolvedValue(made);
      await expect(useBookingStore.getState().create()).rejects.toBeInstanceOf(BookingOutcomeUnknownError);
    });

    it('says the outcome is unknown when the check fails too', async () => {
      mocked.createBooking.mockRejectedValue(offline());
      mocked.getCurrentBooking.mockRejectedValue(offline());
      const result = useBookingStore.getState().create();
      await expect(result).rejects.toBeInstanceOf(BookingOutcomeUnknownError);
      await expect(result).rejects.toThrow(/Check Booking before you try again/);
    });

    it('does not check anything after other failures', async () => {
      mocked.createBooking.mockRejectedValue(new ApiError('CARD_DECLINED', 'no', 402));
      await expect(useBookingStore.getState().create()).rejects.toMatchObject({ code: 'CARD_DECLINED' });
      expect(mocked.getCurrentBooking).not.toHaveBeenCalled();
    });

    it('treats a return as done when the booking is returned on the server', async () => {
      useBookingStore.setState({ current: made });
      const returned = { ...made, status: 'returned' } as Booking;
      mocked.returnBooking.mockRejectedValue(offline());
      mocked.getBooking.mockResolvedValue(returned);
      await expect(useBookingStore.getState().returnBooking()).resolves.toBe(returned);
      expect(mocked.getBooking).toHaveBeenCalledWith('new');
      expect(useBookingStore.getState()).toMatchObject({ current: null, lastReturned: returned });
    });

    it('says it does not know when the booking still looks active (only a snapshot)', async () => {
      useBookingStore.setState({ current: made });
      mocked.returnBooking.mockRejectedValue(new ApiError('INTERNAL', 'boom', 503));
      mocked.getBooking.mockResolvedValue(made);
      await expect(useBookingStore.getState().returnBooking()).rejects.toBeInstanceOf(BookingOutcomeUnknownError);
      expect(useBookingStore.getState().current).toBe(made);
    });

    it('says the outcome of a return is unknown when the check fails too', async () => {
      useBookingStore.setState({ current: made });
      mocked.returnBooking.mockRejectedValue(offline());
      mocked.getBooking.mockRejectedValue(offline());
      await expect(useBookingStore.getState().returnBooking()).rejects.toThrow(/may or may not be returned/);
    });
  });

  describe('loading and changing at the same time', () => {
    const deferred = <T,>() => {
      let resolve: (v: T) => void = () => undefined;
      const promise = new Promise<T>((res) => (resolve = res));
      return { promise, resolve };
    };

    it('does not leave status on loading when the session counter dropped the answer', async () => {
      const d = deferred<Booking | null>();
      mocked.getCurrentBooking.mockReturnValue(d.promise);
      const pending = useBookingStore.getState().loadCurrent();
      expect(useBookingStore.getState().status).toBe('loading');
      useAuthStore.setState({ status: 'signedIn', token: 't', user: { id: 'u1' } as never }); // new session, no clear
      d.resolve(booking);
      await pending;
      expect(useBookingStore.getState().status).toBe('idle');
      expect(useBookingStore.getState().current).toBeNull();
    });

    it('lets a newer load keep the loading state when an older dropped one ends', async () => {
      const first = deferred<Booking | null>();
      const second = deferred<Booking | null>();
      mocked.getCurrentBooking.mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise);
      const a = useBookingStore.getState().loadCurrent();
      useAuthStore.setState({ status: 'signedIn', token: 't', user: { id: 'u1' } as never });
      const b = useBookingStore.getState().loadCurrent();
      first.resolve(null);
      await a;
      expect(useBookingStore.getState().status).toBe('loading');
      second.resolve(booking);
      await b;
      expect(useBookingStore.getState()).toMatchObject({ status: 'ready', current: booking });
    });

    it('does not let a load that started before create overwrite the new booking', async () => {
      const d = deferred<Booking | null>();
      mocked.getCurrentBooking.mockReturnValue(d.promise);
      const load = useBookingStore.getState().loadCurrent();
      useBookingStore.getState().setDraft(fullDraft);
      mocked.createBooking.mockResolvedValue(booking);
      await useBookingStore.getState().create();
      d.resolve(null); // the old answer: "no booking"
      await load;
      expect(useBookingStore.getState()).toMatchObject({ current: booking, status: 'ready' });
    });

    it('does not let a load that started before a return bring the booking back', async () => {
      useBookingStore.setState({ current: booking });
      const d = deferred<Booking | null>();
      mocked.getCurrentBooking.mockReturnValue(d.promise);
      const load = useBookingStore.getState().loadCurrent();
      mocked.returnBooking.mockResolvedValue({ ...booking, status: 'returned' });
      await useBookingStore.getState().returnBooking();
      d.resolve(booking);
      await load;
      expect(useBookingStore.getState().current).toBeNull();
    });
  });

  describe('late answers after the session ended', () => {
    const deferred = <T,>() => {
      let resolve: (v: T) => void = () => undefined;
      let reject: (e: unknown) => void = () => undefined;
      const promise = new Promise<T>((res, rej) => {
        resolve = res;
        reject = rej;
      });
      return { promise, resolve, reject };
    };
    const signIn = (id: string) => useAuthStore.setState({ status: 'signedIn', token: 't' + id, user: { id } as never });

    it('ignores a loadCurrent that answers after logout', async () => {
      signIn('u1');
      const d = deferred<Booking | null>();
      mocked.getCurrentBooking.mockReturnValue(d.promise);
      const pending = useBookingStore.getState().loadCurrent();
      useAuthStore.setState({ status: 'signedOut', token: null, user: null });
      d.resolve(booking);
      await pending;
      expect(useBookingStore.getState()).toMatchObject({ current: null, status: 'idle' });
    });

    it('ignores a failed loadCurrent from an earlier session', async () => {
      signIn('u1');
      const d = deferred<Booking | null>();
      mocked.getCurrentBooking.mockReturnValue(d.promise);
      const pending = useBookingStore.getState().loadCurrent();
      useAuthStore.setState({ status: 'signedOut', token: null, user: null });
      d.reject(new ApiError('NETWORK_ERROR', 'offline'));
      await expect(pending).rejects.toBeDefined();
      expect(useBookingStore.getState()).toMatchObject({ status: 'idle', error: null });
    });

    it('does not give the next account the booking the first one was creating', async () => {
      signIn('u1');
      useBookingStore.getState().setDraft(fullDraft);
      const d = deferred<Booking>();
      mocked.createBooking.mockReturnValue(d.promise);
      const pending = useBookingStore.getState().create();
      signIn('u2');
      d.resolve(booking);
      await expect(pending).resolves.toBe(booking);
      expect(useBookingStore.getState().current).toBeNull();
    });

    it('does not store a return that finishes after logout', async () => {
      signIn('u1');
      useBookingStore.setState({ current: booking });
      const d = deferred<Booking>();
      mocked.returnBooking.mockReturnValue(d.promise);
      const pending = useBookingStore.getState().returnBooking();
      useAuthStore.setState({ status: 'signedOut', token: null, user: null });
      d.resolve({ ...booking, status: 'returned' });
      await pending;
      expect(useBookingStore.getState().lastReturned).toBeNull();
    });

    it('still stores answers of the session that is current', async () => {
      signIn('u1');
      mocked.getCurrentBooking.mockResolvedValue(booking);
      await useBookingStore.getState().loadCurrent();
      expect(useBookingStore.getState().current).toBe(booking);
    });

    it('forgets the first account when another one signs in directly', () => {
      signIn('u1');
      useBookingStore.setState({ current: booking, draft: fullDraft, status: 'ready' });
      signIn('u2');
      expect(useBookingStore.getState()).toMatchObject({ current: null, draft: EMPTY_DRAFT, status: 'idle' });
    });

    it('keeps everything when the same account updates its profile', () => {
      signIn('u1');
      useBookingStore.setState({ current: booking });
      useAuthStore.setState({ user: { id: 'u1', name: 'New' } as never });
      expect(useBookingStore.getState().current).toBe(booking);
    });
  });
});
