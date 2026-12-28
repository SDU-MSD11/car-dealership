import * as cars from '@/features/cars';

describe('cars barrel', () => {
  it.each([
    'useCarStore',
    'DEFAULT_FILTERS',
    'activeFilterCount',
    'CarCard',
    'CarSummaryCard',
    'CarPreviewList',
    'CarPaginatedList',
    'CarIllustration',
    'CarFilterForm',
    'CarSpecGrid',
    'IncludedList',
    'goBack',
  ])('exports %s', (name) => {
    expect((cars as Record<string, unknown>)[name]).toBeDefined();
  });
});
