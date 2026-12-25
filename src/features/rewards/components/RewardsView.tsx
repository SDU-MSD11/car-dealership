import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import type { Href } from 'expo-router';
import { Screen } from '@/components/layout/Screen';
import { AppText, Button, Card, EmptyState, ErrorState, LoadingState } from '@/components/ui';
import { goBackOr, loginHref, toFormError } from '@/features/auth';
import { ConfirmSheet } from '@/features/profile';
import { useAsync } from '@/hooks/useAsync';
import { api } from '@/utils/api';
import type { AvailableReward, Reward } from '@/utils/api';
import { useAuthStore } from '@/store/useAuthStore';
import { RewardCard, formatPoints } from './RewardCard';

/** Rewards screen: the points balance, the rewards to redeem and the ones waiting for the next booking. */
export const RewardsView = () => {
  const router = useRouter();
  const status = useAuthStore((s) => s.status);
  const user = useAuthStore((s) => s.user);
  const setUser = useAuthStore((s) => s.setUser);
  const userId = user?.id ?? null;
  const rewards = useAsync(() => (status === 'signedIn' ? api.getRewards() : Promise.resolve(null)), [status, userId]);

  const [points, setPoints] = useState<number | null>(null);
  const [available, setAvailable] = useState<AvailableReward[]>([]);
  const [pending, setPending] = useState<Reward | null>(null);
  const [redeeming, setRedeeming] = useState(false);
  const [redeemError, setRedeemError] = useState<string | null>(null);

  // The screen stays mounted in its tab: another account must never see the previous points or choices.
  useEffect(() => {
    setPoints(null);
    setAvailable([]);
    setPending(null);
    setRedeemError(null);
  }, [userId]);

  const data = rewards.data;
  useEffect(() => {
    if (!data) return;
    setPoints(data.points);
    setAvailable(data.available);
    const current = useAuthStore.getState().user;
    if (current && current.points !== data.points) setUser({ ...current, points: data.points });
  }, [data, setUser]);

  const back = () => goBackOr(router, '/profile');
  const footer = <Button title="Back to Profile" variant="outline" iconLeft="chevron-left" onPress={back} />;

  const redeem = async () => {
    if (!pending || redeeming) return;
    const owner = useAuthStore.getState().user?.id;
    setRedeeming(true);
    setRedeemError(null);
    try {
      const result = await api.redeemReward(pending.id);
      // Another account may be signed in by now: its points are not ours to overwrite.
      if (useAuthStore.getState().user?.id !== owner) return;
      setPoints(result.points);
      setAvailable(result.available);
      const current = useAuthStore.getState().user;
      if (current) setUser({ ...current, points: result.points });
      setPending(null);
    } catch (e) {
      const err = toFormError(e);
      setRedeemError(err.code === 'NOT_ENOUGH_POINTS' ? "You don't have enough points for this reward." : err.message);
      if (err.code === 'NOT_ENOUGH_POINTS') void rewards.reload();
    } finally {
      setRedeeming(false);
    }
  };

  if (status === 'signedOut') {
    return (
      <Screen title="Rewards" testID="rewards-screen" footer={footer}>
        <EmptyState
          icon="gift"
          title="Log in to see your rewards"
          message="Points are added to your account when you return a car."
          action={{ label: 'Log in', onPress: () => router.push(loginHref('profile', { next: '/profile/rewards' }) as Href) }}
        />
      </Screen>
    );
  }

  if (points === null) {
    return (
      <Screen title="Rewards" testID="rewards-screen" footer={footer}>
        {rewards.error ? (
          <ErrorState message={toFormError(rewards.error).message} onRetry={() => void rewards.reload()} />
        ) : (
          <LoadingState label="Loading your rewards" />
        )}
      </Screen>
    );
  }

  const list = data?.rewards ?? [];
  const after = pending ? points - pending.cost : points;

  return (
    <Screen title="Rewards" testID="rewards-screen" footer={footer} onRefresh={() => void rewards.reload()} refreshing={rewards.loading}>
      <Card variant="tint" padded={false} className="items-center py-2.5" accessible accessibilityLabel={`Your points: ${formatPoints(points)}`}>
        <AppText>Your points</AppText>
        <AppText variant="result">{formatPoints(points)}</AppText>
      </Card>
      <View className="h-px bg-line" />

      {list.length === 0 ? (
        <EmptyState icon="gift" title="No rewards right now" message="Check back soon." />
      ) : (
        list.map((reward) => (
          <RewardCard
            key={reward.id}
            reward={reward}
            points={points}
            busy={redeeming}
            onUse={(r) => {
              setRedeemError(null);
              setPending(r);
            }}
          />
        ))
      )}

      {available.length > 0 ? (
        <Card testID="redeemed-rewards" className="gap-1">
          <AppText variant="subheading">Applied to your next booking</AppText>
          {available.map((item, i) => (
            <AppText key={`${item.id}-${i}`} tone="soft">
              {item.title}
            </AppText>
          ))}
        </Card>
      ) : null}

      <ConfirmSheet
        visible={!!pending}
        title={pending ? `Use ${formatPoints(pending.cost)} points?` : ''}
        message={
          pending
            ? `${pending.title}: ${pending.subtitle}. It is applied to your next booking and the points are spent now. You will have ${formatPoints(after)} points left.`
            : undefined
        }
        confirmLabel="Use points"
        loading={redeeming}
        error={redeemError}
        onConfirm={redeem}
        onCancel={() => setPending(null)}
      />
    </Screen>
  );
};
