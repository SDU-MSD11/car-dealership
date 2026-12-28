import { render } from '@testing-library/react-native';
import { ICON_NAMES, Icon } from '@/components/ui/Icon';

describe('Icon', () => {
  it('draws every named icon', () => {
    expect(ICON_NAMES.length).toBeGreaterThanOrEqual(35);
    ICON_NAMES.forEach((name) => {
      const { toJSON, unmount } = render(<Icon name={name} testID={`icon-${name}`} />);
      expect(toJSON()).not.toBeNull();
      unmount();
    });
  });

  it('includes every icon required by the design', () => {
    [
      'home', 'key', 'person', 'chat-question', 'search', 'crosshair', 'filters', 'sliders', 'chevron-left', 'chevron-right',
      'chevron-up', 'chevron-down', 'warning', 'seat', 'gearbox', 'fuel', 'bag', 'check', 'calendar', 'clock', 'pin', 'card',
      'navigation', 'gift', 'logout', 'phone', 'eye', 'eye-off', 'tag', 'close', 'trash', 'success-solid', 'danger-solid', 'warning-solid',
    ].forEach((name) => expect(ICON_NAMES).toContain(name));
  });

  it('applies size and tone colours', () => {
    const { getByTestId } = render(<Icon name="check" size={30} tone="negative" testID="i" />);
    const svg = getByTestId('i', { hidden: true });
    expect(svg.props.width).toBe(30);
    expect(svg.props.stroke).toBe('#e81739');
  });

  it('lets a raw colour override the tone', () => {
    const { getByTestId } = render(<Icon name="check" color="#123456" testID="i" />);
    expect(getByTestId('i', { hidden: true }).props.stroke).toBe('#123456');
  });

  it('draws the glyph larger inside the same box when scaled, around the centre', () => {
    const { getByTestId } = render(<Icon name="home" size={24} scale={1.2} testID="i" />);
    const svg = getByTestId('i', { hidden: true });
    expect(svg.props.width).toBe(24);
    expect([svg.props.minX, svg.props.minY, svg.props.vbWidth, svg.props.vbHeight]).toEqual([2, 2, 20, 20]);
    const plain = render(<Icon name="home" testID="j" />).getByTestId('j', { hidden: true });
    expect([plain.props.minX, plain.props.vbWidth]).toEqual([0, 24]);
  });

  it('crops the result icons to their glyph so they fill the box', () => {
    const box = (name: 'success-solid' | 'danger-solid' | 'warning-solid') => {
      const p = render(<Icon name={name} size={54} testID={name} />).getByTestId(name, { hidden: true }).props;
      return [p.minX, p.vbWidth];
    };
    expect(box('success-solid')).toEqual([2, 44]);
    expect(box('danger-solid')).toEqual([3, 42]);
    expect(box('warning-solid')).toEqual([3, 42]);
  });
});
