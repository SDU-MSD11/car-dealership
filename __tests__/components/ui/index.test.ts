import * as ui from '@/components/ui';

describe('ui barrel', () => {
  it('exports every component', () => {
    [
      'AppText', 'Button', 'Icon', 'TextField', 'LinkText', 'Card', 'InfoRow', 'InfoList', 'ListRow', 'StepProgress', 'StepLabel',
      'StepBars', 'StatusBanner', 'Toggle', 'Checkbox', 'Accordion', 'SegmentSlider', 'Chip', 'BottomSheet', 'LoadingState',
      'ErrorState', 'EmptyState',
    ].forEach((name) => expect((ui as Record<string, unknown>)[name]).toBeDefined());
  });
});
