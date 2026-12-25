import {
  deltaToZoom,
  parseMapMessage,
  serializeState,
  serializeView,
  zoomToDeltas,
} from '@/features/map/utils/messages';

describe('parseMapMessage', () => {
  it('accepts the simple messages', () => {
    expect(parseMapMessage('{"type":"ready"}')).toEqual({ type: 'ready' });
    expect(parseMapMessage('{"type":"error"}')).toEqual({ type: 'error' });
    expect(parseMapMessage('{"type":"tiles"}')).toEqual({ type: 'tiles' });
    expect(parseMapMessage('{"type":"tap"}')).toEqual({ type: 'tap' });
  });

  it('accepts a pin and a move', () => {
    expect(parseMapMessage('{"type":"pin","id":"c1"}')).toEqual({ type: 'pin', id: 'c1' });
    expect(parseMapMessage('{"type":"move","latitude":55.7,"longitude":12.6,"zoom":15}')).toEqual({
      type: 'move',
      latitude: 55.7,
      longitude: 12.6,
      zoom: 15,
    });
  });

  it.each([
    ['non-string input', 42],
    ['not JSON', 'hello'],
    ['JSON null', 'null'],
    ['JSON array', '[1]'],
    ['unknown type', '{"type":"hack"}'],
    ['missing type', '{"id":"x"}'],
    ['pin without id', '{"type":"pin"}'],
    ['pin with empty id', '{"type":"pin","id":""}'],
    ['pin with a numeric id', '{"type":"pin","id":7}'],
    ['pin with a huge id', JSON.stringify({ type: 'pin', id: 'x'.repeat(65) })],
    ['move with a string latitude', '{"type":"move","latitude":"1","longitude":2,"zoom":3}'],
    ['move out of range latitude', '{"type":"move","latitude":91,"longitude":2,"zoom":3}'],
    ['move out of range longitude', '{"type":"move","latitude":1,"longitude":181,"zoom":3}'],
    ['move without zoom', '{"type":"move","latitude":1,"longitude":2}'],
    ['move with absurd zoom', '{"type":"move","latitude":1,"longitude":2,"zoom":99}'],
    ['oversized payload', JSON.stringify({ type: 'tap', pad: 'x'.repeat(3000) })],
  ])('rejects %s', (_name, raw) => {
    expect(parseMapMessage(raw)).toBeNull();
  });
});

describe('serializeState', () => {
  it('drops pins with invalid coordinates and unknown fields', () => {
    const json = serializeState({
      pins: [
        { id: 'a', latitude: 55, longitude: 12, label: '349 kr', extra: 1 } as never,
        { id: 'b', latitude: NaN, longitude: 12, label: 'x' },
        { id: 'c', latitude: 55, longitude: 500, label: 'y' },
      ],
      selectedId: 'a',
      user: { latitude: 55, longitude: 12 },
      accuracy: 20,
    });
    expect(JSON.parse(json)).toEqual({
      type: 'state',
      pins: [{ id: 'a', latitude: 55, longitude: 12, label: '349 kr' }],
      selectedId: 'a',
      user: { latitude: 55, longitude: 12 },
      accuracy: 20,
    });
  });

  it('nulls an invalid user and accuracy', () => {
    const parsed = JSON.parse(serializeState({ pins: [], selectedId: null, user: { latitude: 999, longitude: 0 }, accuracy: NaN }));
    expect(parsed.user).toBeNull();
    expect(parsed.accuracy).toBeNull();
  });

  it('keeps hostile labels as plain JSON data', () => {
    const label = '</script><img src=x onerror=alert(1)>';
    const parsed = JSON.parse(serializeState({ pins: [{ id: 'a', latitude: 1, longitude: 1, label }], selectedId: null, user: null, accuracy: null }));
    expect(parsed.pins[0].label).toBe(label);
  });
});

describe('serializeView and zoom helpers', () => {
  it('serialises a view', () => {
    expect(JSON.parse(serializeView({ latitude: 1, longitude: 2, zoom: 14 }))).toEqual({ type: 'view', latitude: 1, longitude: 2, zoom: 14 });
  });

  it('converts between deltas and zoom', () => {
    expect(deltaToZoom(zoomToDeltas(14).latitudeDelta)).toBe(14);
    expect(deltaToZoom(0.03)).toBe(14);
  });

  it('clamps zoom to a sane range', () => {
    expect(deltaToZoom(1e-12)).toBe(18);
    expect(deltaToZoom(1000)).toBe(1);
    expect(deltaToZoom(NaN)).toBe(14);
  });
});
