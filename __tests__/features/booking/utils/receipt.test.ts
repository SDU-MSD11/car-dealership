import { Platform, Share } from 'react-native';
import type { Booking } from '@/utils/api';
import { buildReceiptText, receiptFileName, saveReceipt } from '@/features/booking/utils/receipt';

const zone = { id: 'zb', name: 'Zone B', place: 'Israels Plads', latitude: 1, longitude: 2 };
const booking = {
  id: 'b1',
  number: 'RK-20418',
  car: { maker: 'Toyota', model: 'Yaris', plate: 'DK 42 817' },
  pickupZone: zone,
  dropoffZone: zone,
  pickupAt: new Date(2026, 11, 18, 10, 0).toISOString(),
  returnAt: new Date(2026, 11, 20, 18, 0).toISOString(),
  paidAt: new Date(2026, 11, 17, 9, 0).toISOString(),
  days: 3,
  pricePerDay: 349,
  subtotal: 1047,
  discount: 0,
  total: 1047,
  extraToPay: 0,
  card: { brand: 'Visa', last4: '4821' },
  vatIncluded: 209.4,
} as unknown as Booking;

describe('receipt', () => {
  const originalOS = Platform.OS;
  afterEach(() => {
    Object.defineProperty(Platform, 'OS', { value: originalOS });
    jest.restoreAllMocks();
  });

  it('builds the receipt text from the booking', () => {
    const text = buildReceiptText(booking);
    expect(text).toContain('Booking number: RK-20418');
    expect(text).toContain('3 days at 349 kr: 1,047 kr');
    expect(text).toContain('Paid with: Visa ending 4821');
    expect(text).toContain('Total paid: 1,047.00 kr');
    expect(text).toContain('VAT included (25%): 209.40 kr');
    expect(text).toContain('simulated');
    expect(text).not.toContain('Reward discount');
    expect(text).not.toContain('Late return');
  });

  it('names the actual return time only when the car has been returned', () => {
    expect(buildReceiptText(booking)).not.toContain('Returned:');
    expect(buildReceiptText({ ...booking, returnedAt: new Date(2026, 11, 20, 19, 5).toISOString() })).toContain('Returned: Sun 20 Dec, 19:05');
  });

  it('lists a reward discount and a late fee when present', () => {
    const text = buildReceiptText({ ...booking, discount: 50, extraToPay: 349 });
    expect(text).toContain('Reward discount: -50 kr');
    expect(text).toContain('Late return, still to pay: 349.00 kr');
  });

  it('keeps the late fee out of everything above the total and lists it after the total as still to pay', () => {
    const lines = buildReceiptText({ ...booking, extraToPay: 349 }).split('\n');
    const total = lines.findIndex((l) => l.startsWith('Total paid'));
    const late = lines.findIndex((l) => l.includes('349.00 kr'));
    expect(total).toBeGreaterThan(-1);
    expect(late).toBeGreaterThan(total);
    expect(lines.slice(0, total).join('\n')).not.toMatch(/extra|late/i);
    expect(lines[late]).toMatch(/still to pay/);
  });

  it('names the file after the booking number', () => {
    expect(receiptFileName(booking)).toBe('receipt-RK-20418.txt');
  });

  it('shares the text on native', async () => {
    Object.defineProperty(Platform, 'OS', { value: 'android' });
    const share = jest.spyOn(Share, 'share').mockResolvedValue({ action: Share.sharedAction });
    await expect(saveReceipt(booking)).resolves.toBe('shared');
    expect(share).toHaveBeenCalledWith(expect.objectContaining({ message: expect.stringContaining('RK-20418') }));
    share.mockResolvedValue({ action: Share.dismissedAction });
    await expect(saveReceipt(booking)).resolves.toBe('dismissed');
  });

  it('downloads a file on web', async () => {
    Object.defineProperty(Platform, 'OS', { value: 'web' });
    const click = jest.fn();
    const link = { click, href: '', download: '' } as unknown as HTMLAnchorElement;
    const doc = {
      createElement: jest.fn(() => link),
      body: { appendChild: jest.fn(), removeChild: jest.fn() },
    };
    (globalThis as unknown as { document: unknown }).document = doc;
    (globalThis as unknown as { URL: unknown }).URL = { createObjectURL: jest.fn(() => 'blob:x'), revokeObjectURL: jest.fn() };
    jest.useFakeTimers();
    await expect(saveReceipt(booking)).resolves.toBe('downloaded');
    expect(link.download).toBe('receipt-RK-20418.txt');
    expect(link.href).toBe('blob:x');
    expect(click).toHaveBeenCalled();
    jest.runAllTimers();
    jest.useRealTimers();
    delete (globalThis as unknown as { document?: unknown }).document;
  });
});
