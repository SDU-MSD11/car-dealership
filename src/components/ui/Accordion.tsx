import { useState } from 'react';
import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import { AppText } from './AppText';
import { Card } from './Card';
import { Icon } from './Icon';

export interface AccordionProps {
  title: string;
  children: ReactNode;
  defaultOpen?: boolean;
  /** Controlled mode. */
  open?: boolean;
  onToggle?: (open: boolean) => void;
  testID?: string;
}

/** Raised card with a bold title and a blue chevron; content shows under a divider when open. */
export const Accordion = ({ title, children, defaultOpen = false, open, onToggle, testID }: AccordionProps) => {
  const [inner, setInner] = useState(defaultOpen);
  const isOpen = open ?? inner;
  const toggle = () => {
    const next = !isOpen;
    if (open === undefined) setInner(next);
    onToggle?.(next);
  };

  return (
    <Card variant="raised" padded={false} shadow={false} testID={testID}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={title}
        accessibilityState={{ expanded: isOpen }}
        onPress={toggle}
        className="min-h-[48px] flex-row items-center justify-between px-4 active:opacity-70"
      >
        <AppText variant="subheading">{title}</AppText>
        <Icon name={isOpen ? 'chevron-up' : 'chevron-down'} tone="link" size={24} strokeWidth={2.4} />
      </Pressable>
      {isOpen ? <View className="border-t border-line px-4 pb-2">{children}</View> : null}
    </Card>
  );
};
