import * as apiModule from '@/utils/api';

describe('api barrel', () => {
  it('exports the client, endpoints and error type', () => {
    expect(apiModule.api.login).toEqual(expect.any(Function));
    expect(apiModule.ApiError).toEqual(expect.any(Function));
    expect(apiModule.request).toEqual(expect.any(Function));
    expect(apiModule.setAuthToken).toEqual(expect.any(Function));
    expect(apiModule.MAX_PICKUP_DAYS_AHEAD).toBe(90);
    expect(apiModule.DEFAULT_TIMEOUT_MS).toBeGreaterThan(0);
  });
});
