import { useCallback, useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { AppText, Button, Card, EmptyState, ErrorState, Icon, LinkText, LoadingState } from '@/components/ui';
import { isApiError } from '@/utils/api';
import type { AddCardInput, PaymentCard } from '@/utils/api';
import { formatCardLabel } from '@/utils/format';
import { usePaymentCardStore } from '../store/usePaymentCardStore';
import { isCardExpired } from '../utils/card';
import { CardForm } from './CardForm';

export interface PaymentCardManagerProps {
  /** Highlights this card (picker mode). */
  selectedId?: string;
  /** When set the list works as a picker: tapping a usable card calls this. */
  onSelect?: (card: PaymentCard) => void;
  /** Start with the add-card form open. */
  startAdding?: boolean;
}

const messageFor = (e: unknown) => (isApiError(e) ? e.message : 'Something went wrong. Try again.');

/** Saved cards: list, add, delete, make default. With `onSelect` it doubles as a card picker. */
export const PaymentCardManager = ({ selectedId, onSelect, startAdding = false }: PaymentCardManagerProps) => {
  const { cards, status, error, load, add, remove, makeDefault } = usePaymentCardStore();
  const [adding, setAdding] = useState(startAdding);
  const [formError, setFormError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const reload = useCallback(() => {
    load().catch(() => undefined);
  }, [load]);

  useEffect(() => {
    reload();
  }, [reload]);

  const run = async (id: string, action: () => Promise<void>) => {
    setBusyId(id);
    setActionError(null);
    try {
      await action();
    } catch (e) {
      setActionError(messageFor(e));
    } finally {
      setBusyId(null);
      setConfirmId(null);
    }
  };

  /** Resolves false when the card was not saved, so the form keeps what was typed. */
  const save = async (input: AddCardInput): Promise<boolean> => {
    setFormError(null);
    try {
      const card = await add(input);
      setAdding(false);
      onSelect?.(card);
      return true;
    } catch (e) {
      setFormError(messageFor(e));
      return false;
    }
  };

  if (status === 'loading' && cards.length === 0) return <LoadingState label="Loading your cards" />;
  if (status === 'error' && cards.length === 0) {
    return <ErrorState title="Could not load your cards" message={error ?? undefined} onRetry={reload} />;
  }

  if (adding) {
    return (
      <CardForm
        onSubmit={save}
        onCancel={cards.length || !onSelect ? () => setAdding(false) : undefined}
        error={formError}
      />
    );
  }

  return (
    <View className="gap-4">
      {cards.length === 0 ? (
        <EmptyState
          icon="card"
          title="No saved cards"
          message="Add a card to pay for your bookings. Payments are simulated in this demo."
        />
      ) : (
        <Card variant="raised" padded={false}>
          {cards.map((card, i) => {
            const expired = isCardExpired(card);
            const selected = card.id === selectedId;
            const last = i === cards.length - 1;
            const label = formatCardLabel(card.brand, card.last4);
            const body = (
              <View className="flex-row items-center gap-3">
                <Icon name="card" />
                <View className="flex-1">
                  <AppText variant="bodyStrong">{label}</AppText>
                  <AppText variant="small" tone={expired ? 'negative' : 'soft'}>
                    {expired ? 'Expired ' : 'Expires '}
                    {String(card.expMonth).padStart(2, '0')}/{String(card.expYear).slice(-2)}
                    {card.isDefault ? '  -  Default' : ''}
                  </AppText>
                </View>
                {selected ? <Icon name="check" tone="positive" /> : null}
              </View>
            );
            return (
              <View key={card.id} className={`gap-1 px-4 py-3 ${last ? '' : 'border-b border-line'}`}>
                {onSelect ? (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Pay with ${label}`}
                    accessibilityState={{ selected, disabled: expired }}
                    disabled={expired}
                    onPress={() => onSelect(card)}
                    className={`min-h-touch justify-center ${expired ? 'opacity-60' : 'active:opacity-70'}`}
                  >
                    {body}
                  </Pressable>
                ) : (
                  body
                )}
                {confirmId === card.id ? (
                  <View className="flex-row items-center gap-4 pl-9">
                    <AppText variant="small">Delete this card?</AppText>
                    <LinkText variant="small" onPress={() => void run(card.id, () => remove(card.id))} accessibilityLabel={`Confirm delete ${label}`}>
                      Yes, delete
                    </LinkText>
                    <LinkText variant="small" onPress={() => setConfirmId(null)}>
                      Keep
                    </LinkText>
                  </View>
                ) : (
                  <View className="flex-row items-center gap-5 pl-9">
                    {card.isDefault ? null : (
                      <LinkText
                        variant="small"
                        disabled={busyId === card.id}
                        onPress={() => void run(card.id, () => makeDefault(card.id))}
                        accessibilityLabel={`Make ${label} default`}
                      >
                        Make default
                      </LinkText>
                    )}
                    <LinkText
                      variant="small"
                      disabled={busyId === card.id}
                      onPress={() => setConfirmId(card.id)}
                      accessibilityLabel={`Delete ${label}`}
                    >
                      Delete
                    </LinkText>
                  </View>
                )}
              </View>
            );
          })}
        </Card>
      )}
      {actionError ? (
        <AppText variant="small" tone="negative" accessibilityRole="alert">
          {actionError}
        </AppText>
      ) : null}
      <Button title="Add card" variant="outline" iconLeft="plus" onPress={() => setAdding(true)} />
    </View>
  );
};
