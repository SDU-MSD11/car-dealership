import { render } from '@testing-library/react-native';
import { CarIllustration } from '@/features/cars';

describe('CarIllustration', () => {
  it.each(['blue', 'white', 'dark'] as const)('renders the %s variant', (variant) => {
    const { getByTestId } = render(<CarIllustration variant={variant} width={180} />);
    expect(getByTestId(`car-illustration-${variant}`).props.accessibilityLabel).toBe(`${variant} car`);
  });

  it('keeps the aspect ratio for width, height or fill', () => {
    const { getByTestId, rerender } = render(<CarIllustration width={90} testID="c" />);
    const { aspectRatio } = getByTestId('c').props.style;
    expect(aspectRatio).toBeCloseTo(1132 / 460);
    expect(getByTestId('c').props.style).toMatchObject({ width: 90 });
    rerender(<CarIllustration height={100} testID="c" />);
    expect(getByTestId('c').props.style).toMatchObject({ height: 100, aspectRatio });
    rerender(<CarIllustration testID="c" accessibilityLabel="Toyota Yaris" />);
    expect(getByTestId('c').props.style).toMatchObject({ width: '100%' });
    expect(getByTestId('c').props.accessibilityLabel).toBe('Toyota Yaris');
  });

  it('gives the taller white car more height at the same width', () => {
    const { getByTestId } = render(<CarIllustration variant="white" width={90} testID="c" />);
    expect(getByTestId('c').props.style.aspectRatio).toBeLessThan(1132 / 460);
  });

  it('falls back to the blue car for unknown variants', () => {
    const { getByTestId } = render(<CarIllustration variant={'x' as never} testID="c" />);
    expect(getByTestId('c')).toBeTruthy();
  });
});
