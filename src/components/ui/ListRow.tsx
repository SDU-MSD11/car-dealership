import { Pressable, View } from 'react-native';
import { AppText } from './AppText';
import { Icon } from './Icon';
import type { IconName } from './Icon';
import { LinkText } from './LinkText';

export interface ListRowProps {
  title: string;
  /** Small muted line above the title ("Pick-up"). */
  label?: string;
  icon?: IconName;
  onPress?: () => void;
  /** Blue underlined action on the right ("Change"). It has its own handler. */
  actionLabel?: string;
  onActionPress?: () => void;
  /** Chevron on the right (default: shown when `onPress` is set). */
  chevron?: boolean;
  /** Divider line under the row (default true). */
  divider?: boolean;
  testID?: string;
}

/** Row with leading icon, bold title and trailing chevron / action. Use inside a raised Card with padded={false}. */
export const ListRow = ({
  title,
  label,
  icon,
  onPress,
  actionLabel,
  onActionPress,
  chevron,
  divider = true,
  testID,
}: ListRowProps) => {
  const showChevron = chevron ?? (!!onPress || !!actionLabel);
  const content = (
    <>
      {icon ? <Icon name={icon} size={24} /> : null}
      <View className="flex-1">
        {label ? (
          <AppText tone="soft">{label}</AppText>
        ) : null}
        <AppText variant="bodyStrong">{title}</AppText>
      </View>
      {actionLabel ? (
        <LinkText onPress={onActionPress ?? onPress} accessibilityLabel={`${actionLabel} ${label ?? title}`}>
          {actionLabel}
        </LinkText>
      ) : null}
      {showChevron ? <Icon name="chevron-right" tone="link" size={18} strokeWidth={2.8} /> : null}
    </>
  );
  const cls = `min-h-[56px] flex-row items-center gap-3 px-4 py-[5.5px] ${divider ? 'border-b border-line' : ''}`;

  if (onPress && !actionLabel) {
    return (
      <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label ? `${label}: ${title}` : title} onPress={onPress} className={`${cls} active:opacity-70`}>
        {content}
      </Pressable>
    );
  }
  return (
    <View testID={testID} className={cls}>
      {content}
    </View>
  );
};
