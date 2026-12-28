import { createRef } from 'react';
import { Linking } from 'react-native';
import { act, fireEvent, render } from '@testing-library/react-native';
import { DEFAULT_MAP_BASE_URL, MAP_USER_AGENT_NAME, MapFrame } from '@/features/map/components/MapFrame';
import type { MapFrameHandle } from '@/features/map/components/mapFrameTypes';

const mockInject = jest.fn();
const mockMount = jest.fn();

jest.mock('react-native-webview', () => {
  const React = require('react');
  const { View } = require('react-native');
  return {
    __esModule: true,
    WebView: React.forwardRef((props: Record<string, unknown>, ref: React.Ref<unknown>) => {
      React.useEffect(() => {
        mockMount();
      }, []);
      React.useImperativeHandle(ref, () => ({ injectJavaScript: mockInject, reload: jest.fn() }));
      return <View {...props} />;
    }),
  };
});

describe('MapFrame (native)', () => {
  beforeEach(() => jest.clearAllMocks());

  it('forwards page messages', () => {
    const onMessage = jest.fn();
    const { getByTestId } = render(<MapFrame html="<p/>" onMessage={onMessage} onFailure={jest.fn()} testID="frame" />);

    fireEvent(getByTestId('frame'), 'message', { nativeEvent: { data: '{"type":"tap"}' } });

    expect(onMessage).toHaveBeenCalledWith('{"type":"tap"}');
  });

  it('posts to the page as an escaped string literal', () => {
    const ref = createRef<MapFrameHandle>();
    render(<MapFrame ref={ref} html="<p/>" onMessage={jest.fn()} onFailure={jest.fn()} />);

    ref.current?.post('{"a":"it\'s \\"x\\""}');

    expect(mockInject).toHaveBeenCalledWith(`window.__host(${JSON.stringify('{"a":"it\'s \\"x\\""}')});true;`);
  });

  it('identifies the app to the tile server', () => {
    const { getByTestId } = render(<MapFrame html="<p/>" onMessage={jest.fn()} onFailure={jest.fn()} testID="frame" />);
    const props = getByTestId('frame').props;

    expect(props.applicationNameForUserAgent).toBe(MAP_USER_AGENT_NAME);
    expect(props.source).toEqual({ html: '<p/>', baseUrl: DEFAULT_MAP_BASE_URL });
    expect(props.onShouldStartLoadWithRequest({ url: DEFAULT_MAP_BASE_URL })).toBe(true);
    expect(props.onShouldStartLoadWithRequest({ url: 'https://evil.example/' })).toBe(false);

  });

  it('mounts a new WebView (new key) after its process died, on both platforms', () => {
    const { getByTestId } = render(<MapFrame html="<p/>" onMessage={jest.fn()} onFailure={jest.fn()} testID="frame" />);
    expect(mockMount).toHaveBeenCalledTimes(1);
    act(() => getByTestId('frame').props.onRenderProcessGone());
    expect(mockMount).toHaveBeenCalledTimes(2);
    act(() => getByTestId('frame').props.onContentProcessDidTerminate());
    expect(mockMount).toHaveBeenCalledTimes(3);
  });

  it('reports load failures', () => {
    const onFailure = jest.fn();
    const { getByTestId } = render(<MapFrame html="" onMessage={jest.fn()} onFailure={onFailure} testID="frame" />);
    fireEvent(getByTestId('frame'), 'error');
    expect(onFailure).toHaveBeenCalled();
  });

  it('never navigates away, but opens the attribution link in the browser', () => {
    const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(true);
    const { getByTestId } = render(<MapFrame html="" onMessage={jest.fn()} onFailure={jest.fn()} testID="frame" />);
    const allow = getByTestId('frame').props.onShouldStartLoadWithRequest as (r: { url: string }) => boolean;

    expect(allow({ url: 'about:blank' })).toBe(true);
    expect(allow({ url: 'data:text/html,x' })).toBe(true);
    expect(allow({ url: 'https://evil.example/' })).toBe(false);
    expect(open).not.toHaveBeenCalled();
    expect(allow({ url: 'https://www.openstreetmap.org/copyright' })).toBe(false);
    expect(open).toHaveBeenCalledWith('https://www.openstreetmap.org/copyright');
  });
});
