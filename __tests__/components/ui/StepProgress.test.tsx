import { render } from '@testing-library/react-native';
import { StepBars, StepLabel, StepProgress } from '@/components/ui/StepProgress';

describe('StepProgress', () => {
  it('shows the label and three segments with the first filled', () => {
    const { getByText, getByTestId } = render(<StepProgress current={1} />);
    expect(getByText('Step 1 of 3')).toBeTruthy();
    expect(getByTestId('step-segment-1').props.className).toContain('bg-accent');
    expect(getByTestId('step-segment-2').props.className).toContain('bg-line');
    expect(getByTestId('step-segment-3').props.className).toContain('bg-line');
  });

  it('fills all segments on the last step and exposes progress', () => {
    const { getByTestId } = render(<StepBars current={3} />);
    expect(getByTestId('step-segment-3').props.className).toContain('bg-accent');
    expect(getByTestId('step-bars').props.accessibilityValue).toMatchObject({ now: 3, max: 3 });
  });

  it('supports another total', () => {
    const { getByText } = render(<StepLabel current={2} total={4} />);
    expect(getByText('Step 2 of 4')).toBeTruthy();
  });
});
