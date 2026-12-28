import { View } from 'react-native';
import { AppText, Card, LinkText } from '@/components/ui';
import type { Quote } from '@/utils/api';
import { formatDays, formatKr } from '@/utils/format';

export interface PriceBoxProps {
  quote: Quote | null;
  loading?: boolean;
  error?: string | null;
  onRetry?: () => void;
}

/** Price breakdown from POST /bookings/quote. The reward row only appears when a reward applies. */
const Line = ({ label, value, testID }: { label: string; value: string; testID?: string }) => (
  <View testID={testID} accessible accessibilityLabel={`${label}: ${value}`} className="flex-row items-center justify-between gap-4">
    <AppText>{label}</AppText>
    <AppText>{value}</AppText>
  </View>
);

export const PriceBox = ({ quote, loading = false, error, onRetry }: PriceBoxProps) => (
  <Card testID="price-box" padded={false} className="px-4 py-3">
    <AppText variant="subheading" className="mb-0.5">
      Price
    </AppText>
    {quote ? (
      <View>
        <Line label={`${formatDays(quote.days)} at ${formatKr(quote.pricePerDay)}`} value={formatKr(quote.subtotal)} />
        <Line label="Insurance" value="Included" />
        {quote.reward ? <Line label={quote.reward.title} value={`-${formatKr(quote.reward.discount)}`} testID="reward-row" /> : null}
        <View className="mt-1.5 border-t border-line pt-1.5">
          <View className="flex-row items-center justify-between">
            <AppText variant="subheading">Total to pay</AppText>
            <AppText variant="subheading" testID="quote-total">
              {formatKr(quote.total)}
            </AppText>
          </View>
        </View>
      </View>
    ) : error ? (
      <View className="items-start gap-1">
        <AppText tone="negative" accessibilityRole="alert">
          {error}
        </AppText>
        {onRetry ? <LinkText onPress={onRetry}>Try again</LinkText> : null}
      </View>
    ) : (
      <AppText tone="soft" accessibilityRole="progressbar" accessibilityLabel="Calculating the price">
        {loading ? 'Calculating the price...' : 'Price not available yet.'}
      </AppText>
    )}
  </Card>
);
