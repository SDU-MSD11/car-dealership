import { router } from 'expo-router';
import { goBack } from '@/features/cars';

describe('goBack', () => {
  beforeEach(() => jest.clearAllMocks());

  it('goes back when there is history', () => {
    (router.canGoBack as jest.Mock).mockReturnValueOnce(true);
    goBack();
    expect(router.back).toHaveBeenCalled();
    expect(router.replace).not.toHaveBeenCalled();
  });

  it('goes to Home when opened directly', () => {
    (router.canGoBack as jest.Mock).mockReturnValueOnce(false);
    goBack();
    expect(router.replace).toHaveBeenCalledWith('/');
  });
});
