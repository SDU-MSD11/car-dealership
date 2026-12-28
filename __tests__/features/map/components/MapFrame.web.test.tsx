import { createRef } from 'react';
import { render } from '@testing-library/react-native';
import { MapFrame } from '@/features/map/components/MapFrame.web';
import type { MapFrameHandle } from '@/features/map/components/mapFrameTypes';

type Listener = (event: { source: unknown; data: unknown }) => void;

describe('MapFrame (web)', () => {
  const listeners = new Set<Listener>();
  const original = { add: (globalThis as any).window?.addEventListener, remove: (globalThis as any).window?.removeEventListener };

  beforeAll(() => {
    (globalThis as any).window = (globalThis as any).window ?? globalThis;
    (window as any).addEventListener = (_: string, l: Listener) => listeners.add(l);
    (window as any).removeEventListener = (_: string, l: Listener) => listeners.delete(l);
  });

  afterAll(() => {
    (window as any).addEventListener = original.add;
    (window as any).removeEventListener = original.remove;
  });

  beforeEach(() => listeners.clear());

  const mount = (onMessage = jest.fn()) => {
    const ref = createRef<MapFrameHandle>();
    const postMessage = jest.fn();
    const view = render(<MapFrame ref={ref} html="<p>map</p>" onMessage={onMessage} onFailure={jest.fn()} testID="web-frame" />);
    const iframe = view.UNSAFE_getByType('iframe' as never);
    const contentWindow = { postMessage };
    // The ref callback target is a DOM element on web; here we attach a stand-in window.
    (iframe.props.ref as { current: unknown }).current = { contentWindow };
    return { ref, postMessage, onMessage, contentWindow, iframe, view };
  };

  it('renders a sandboxed iframe with the page', () => {
    const { iframe } = mount();
    expect(iframe.props.srcDoc).toBe('<p>map</p>');
    expect(iframe.props.sandbox).not.toContain('allow-same-origin');
    expect(iframe.props.sandbox).toContain('allow-scripts');
  });

  it('only accepts string messages from its own iframe', () => {
    const { onMessage, contentWindow } = mount();
    const [listener] = [...listeners];

    listener({ source: contentWindow, data: '{"type":"tap"}' });
    listener({ source: {}, data: '{"type":"pin","id":"x"}' });
    listener({ source: contentWindow, data: { type: 'tap' } });

    expect(onMessage).toHaveBeenCalledTimes(1);
    expect(onMessage).toHaveBeenCalledWith('{"type":"tap"}');
  });

  it('posts messages into the iframe', () => {
    const { ref, postMessage } = mount();
    ref.current?.post('{"type":"view"}');
    expect(postMessage).toHaveBeenCalledWith('{"type":"view"}', '*');
  });

  it('removes its listener on unmount', () => {
    const { view } = mount();
    expect(listeners.size).toBe(1);
    view.unmount();
    expect(listeners.size).toBe(0);
  });
});
