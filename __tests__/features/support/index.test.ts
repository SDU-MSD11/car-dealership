import * as support from '@/features/support';

describe('features/support barrel', () => {
  it('exports the public API', () => {
    expect(support.SupportForm).toBeDefined();
    expect(support.SUPPORT_PHONE).toBeDefined();
    expect(support.OPENING_HOURS).toBeDefined();
    expect(support.telUrl).toBeDefined();
  });
});
