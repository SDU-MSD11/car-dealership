import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import { storage } from '@/utils/storage';

describe('storage (native)', () => {
  beforeEach(() => {
    (SecureStore as unknown as { __reset: () => void }).__reset();
    jest.clearAllMocks();
  });

  it('round trips values through secure store', async () => {
    await storage.setItem('k', 'v');
    expect(await storage.getItem('k')).toBe('v');
    await storage.removeItem('k');
    expect(await storage.getItem('k')).toBeNull();
  });

  it('never throws when the keystore fails', async () => {
    (SecureStore.getItemAsync as jest.Mock).mockRejectedValueOnce(new Error('x'));
    (SecureStore.setItemAsync as jest.Mock).mockRejectedValueOnce(new Error('x'));
    (SecureStore.deleteItemAsync as jest.Mock).mockRejectedValueOnce(new Error('x'));
    expect(await storage.getItem('k')).toBeNull();
    await expect(storage.setItem('k', 'v')).resolves.toBeUndefined();
    await expect(storage.removeItem('k')).resolves.toBeUndefined();
  });
});

describe('storage (web)', () => {
  const original = Platform.OS;
  beforeEach(() => {
    jest.clearAllMocks();
    Platform.OS = 'web';
    const map = new Map<string, string>();
    (globalThis as unknown as { localStorage: Storage }).localStorage = {
      getItem: (k: string) => (map.has(k) ? (map.get(k) as string) : null),
      setItem: (k: string, v: string) => void map.set(k, v),
      removeItem: (k: string) => void map.delete(k),
    } as Storage;
  });
  afterEach(() => {
    Platform.OS = original;
    delete (globalThis as unknown as { localStorage?: Storage }).localStorage;
  });

  it('uses localStorage on web', async () => {
    await storage.setItem('k', 'v');
    expect(await storage.getItem('k')).toBe('v');
    expect(SecureStore.setItemAsync).not.toHaveBeenCalled();
    await storage.removeItem('k');
    expect(await storage.getItem('k')).toBeNull();
  });

  it('is a no-op without localStorage', async () => {
    delete (globalThis as unknown as { localStorage?: Storage }).localStorage;
    expect(await storage.getItem('k')).toBeNull();
    await expect(storage.setItem('k', 'v')).resolves.toBeUndefined();
    await expect(storage.removeItem('k')).resolves.toBeUndefined();
  });
});
