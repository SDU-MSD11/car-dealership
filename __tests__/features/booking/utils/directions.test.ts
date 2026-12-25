import { Linking } from 'react-native';
import { directionsUrl, openDirections } from '@/features/booking/utils/directions';

describe('directions', () => {
  afterEach(() => jest.restoreAllMocks());

  it('builds a maps link to the coordinates', () => {
    expect(directionsUrl(55.6831, 12.5716)).toContain('destination=55.6831,12.5716');
  });

  it('opens the maps app through Linking', async () => {
    const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(true);
    await expect(openDirections(1, 2)).resolves.toBe(true);
    expect(open).toHaveBeenCalledWith(expect.stringContaining('destination=1,2'));
  });

  it('reports false when nothing can open it', async () => {
    jest.spyOn(Linking, 'openURL').mockRejectedValue(new Error('no app'));
    await expect(openDirections(1, 2)).resolves.toBe(false);
  });
});
