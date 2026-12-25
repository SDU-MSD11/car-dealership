import { act, renderHook, waitFor } from '@testing-library/react-native';
import { useAsync } from '@/hooks/useAsync';

describe('useAsync', () => {
  it('loads data on mount', async () => {
    const loader = jest.fn().mockResolvedValue('ok');
    const { result } = renderHook(() => useAsync(loader, []));
    expect(result.current.loading).toBe(true);
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current).toMatchObject({ data: 'ok', error: null });
  });

  it('captures errors and can retry', async () => {
    const loader = jest.fn().mockRejectedValueOnce(new Error('boom')).mockResolvedValueOnce('fine');
    const { result } = renderHook(() => useAsync(loader, []));
    await waitFor(() => expect(result.current.error?.message).toBe('boom'));
    await act(async () => {
      await result.current.reload();
    });
    expect(result.current).toMatchObject({ data: 'fine', error: null, loading: false });
  });

  it('wraps non-error rejections and reruns when deps change', async () => {
    const loader = jest.fn().mockRejectedValueOnce('nope').mockResolvedValue('two');
    const { result, rerender } = renderHook(({ id }: { id: number }) => useAsync(loader, [id]), { initialProps: { id: 1 } });
    await waitFor(() => expect(result.current.error?.message).toBe('nope'));
    rerender({ id: 2 });
    await waitFor(() => expect(result.current.data).toBe('two'));
    expect(loader).toHaveBeenCalledTimes(2);
  });

  it('ignores results after unmount', async () => {
    let resolve: (v: string) => void = () => {};
    const loader = jest.fn(() => new Promise<string>((r) => (resolve = r)));
    const { result, unmount } = renderHook(() => useAsync(loader, []));
    unmount();
    await act(async () => resolve('late'));
    expect(result.current.data).toBeNull();
  });
});
