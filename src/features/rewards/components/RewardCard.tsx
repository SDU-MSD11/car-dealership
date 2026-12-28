import { View } from 'react-native';
import { AppText, Button, Card, Icon } from '@/components/ui';
import { CarIllustration } from '@/features/cars';
import type { Reward } from '@/utils/api';

export const formatPoints = (n: number): string => n.toLocaleString('en-US');

export interface RewardCardProps {
  reward: Reward;
  points: number;
  busy?: boolean;
  onUse: (reward: Reward) => void;
}

/** One reward: thumbnail, title, subtitle and the "Use N points" button (disabled when unaffordable). */
export const RewardCard = ({ reward, points, busy = false, onUse }: RewardCardProps) => {
  const missing = reward.cost - points;
  const affordable = missing <= 0;
  return (
    <Card testID={`reward-${reward.id}`} padded={false} className="gap-3 p-3">
      <View className="flex-row items-center gap-4">
        <View className="h-16 w-[104px] items-center justify-center overflow-hidden rounded-button bg-tint">
          {reward.illustration === 'tag' ? (
            <Icon name="tag" size={40} tone="ink" strokeWidth={1.6} />
          ) : (
            <CarIllustration variant={reward.illustration} width={88} height={36} accessibilityLabel="" />
          )}
        </View>
        <View className="flex-1">
          <AppText variant="subheading">{reward.title}</AppText>
          <AppText tone="soft">{reward.subtitle}</AppText>
        </View>
      </View>
      <Button
        title={`Use ${formatPoints(reward.cost)} points`}
        compact
        disabled={!affordable || busy}
        accessibilityHint={affordable ? undefined : `You need ${formatPoints(missing)} more points`}
        onPress={() => onUse(reward)}
      />
      {affordable ? null : (
        <AppText variant="small" tone="soft" className="text-center">
          {`You need ${formatPoints(missing)} more points`}
        </AppText>
      )}
    </Card>
  );
};
