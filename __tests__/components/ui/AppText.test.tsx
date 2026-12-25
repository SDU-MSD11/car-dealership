import { render } from '@testing-library/react-native';
import { AppText } from '@/components/ui/AppText';

describe('AppText', () => {
  it('renders children with the body variant and ink tone by default', () => {
    const { getByText } = render(<AppText>Hello</AppText>);
    const className = getByText('Hello').props.className as string;
    expect(className).toContain('font-body');
    expect(className).toContain('text-body');
    expect(className).toContain('text-ink');
  });

  it('maps variants to font family and size tokens and tones to colours', () => {
    const { getByText } = render(
      <>
        <AppText variant="result" tone="positive">A</AppText>
        <AppText variant="smallStrong" tone="soft" className="mt-2">B</AppText>
      </>,
    );
    expect(getByText('A').props.className).toContain('font-body-bold text-result text-positive');
    expect(getByText('B').props.className).toContain('font-body-bold text-small text-ink-soft mt-2');
  });
});
