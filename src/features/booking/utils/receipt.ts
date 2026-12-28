import { Platform, Share } from 'react-native';
import type { Booking } from '@/utils/api';
import {
  formatCardLabel,
  formatDays,
  formatKr,
  formatKrDecimals,
  formatLongDate,
  formatRentalRange,
  formatShortDateTime,
} from '@/utils/format';

/** Plain text receipt. Contains the card brand and last four digits only. */
export const buildReceiptText = (b: Booking): string => {
  const lines = [
    'Receipt',
    '',
    `Booking number: ${b.number}`,
    `Car: ${b.car.maker} ${b.car.model} (${b.car.plate})`,
    `Paid on: ${formatLongDate(b.paidAt)}`,
    `Rental: ${formatRentalRange(b.pickupAt, b.returnAt)}`,
    `Pick-up: ${formatShortDateTime(b.pickupAt)}, ${b.pickupZone.name}, ${b.pickupZone.place}`,
    `Return: ${formatShortDateTime(b.returnAt)}, ${b.dropoffZone.name}, ${b.dropoffZone.place}`,
    ...(b.returnedAt ? [`Returned: ${formatShortDateTime(b.returnedAt)}`] : []),
    `${formatDays(b.days)} at ${formatKr(b.pricePerDay)}: ${formatKr(b.subtotal)}`,
  ];
  if (b.discount > 0) lines.push(`Reward discount: -${formatKr(b.discount)}`);
  lines.push(
    `Paid with: ${formatCardLabel(b.card.brand, b.card.last4)}`,
    '',
    `Total paid: ${formatKrDecimals(b.total)}`,
    `VAT included (25%): ${formatKrDecimals(b.vatIncluded)}`,
  );
  // The late fee is owed on top of what was paid when booking and has not been charged yet.
  if (b.extraToPay > 0) lines.push(`Late return, still to pay: ${formatKrDecimals(b.extraToPay)}`);
  lines.push(
    '',
    'Payments are simulated in this demo.',
  );
  return lines.join('\n');
};

export const receiptFileName = (b: Pick<Booking, 'number'>): string => `receipt-${b.number}.txt`;

export type SaveResult = 'downloaded' | 'shared' | 'dismissed';

/** Web: downloads a .txt file. Native: opens the system share sheet with the receipt text. */
export const saveReceipt = async (booking: Booking): Promise<SaveResult> => {
  const text = buildReceiptText(booking);
  if (Platform.OS === 'web') {
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = receiptFileName(booking);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return 'downloaded';
  }
  const result = await Share.share({ title: `Receipt ${booking.number}`, message: text });
  return result.action === Share.dismissedAction ? 'dismissed' : 'shared';
};
