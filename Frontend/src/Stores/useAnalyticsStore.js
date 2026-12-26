import { create } from 'zustand';
import api, { getApiErrorMessage } from '../lib/axios';

const DEFAULT_FILTERS = {
  store: '',
  rating: '',
  feature: '',
  sentiment: '',
  from: '',
  to: '',
};

function buildFilterParams(filters, extra = {}) {
  const params = {};
  Object.entries({ ...filters, ...extra }).forEach(([key, value]) => {
    if (value !== '' && value !== null && value !== undefined) {
      params[key] = value;
    }
  });
  return params;
}

const useAnalyticsStore = create((set, get) => ({
  activeProductId: null,
  analytics: null,
  analyticsProductId: null,
  reviewsProductId: null,
  reviewsData: {
    reviews: [],
    total: 0,
    page: 1,
    limit: 50,
  },
  filters: { ...DEFAULT_FILTERS },
  loadingAnalytics: false,
  loadingReviews: false,
  error: null,
  _analyticsSeq: 0,
  _reviewsSeq: 0,

  prepareForProduct: (productId) => {
    if (!productId || get().activeProductId === productId) return;
    set({
      activeProductId: productId,
      analytics: null,
      analyticsProductId: null,
      reviewsProductId: null,
      reviewsData: { reviews: [], total: 0, page: 1, limit: 50 },
      filters: { ...DEFAULT_FILTERS },
      loadingAnalytics: true,
      loadingReviews: true,
      error: null,
    });
  },

  setFilter: (key, value) => {
    set((state) => ({
      filters: { ...state.filters, [key]: value },
    }));
  },

  setFilters: (partialFilters) => {
    set((state) => ({
      filters: { ...state.filters, ...partialFilters },
    }));
  },

  resetFilters: () => {
    set({ filters: { ...DEFAULT_FILTERS } });
  },

  fetchAnalytics: async (productId) => {
    const seq = get()._analyticsSeq + 1;
    set({
      _analyticsSeq: seq,
      activeProductId: productId,
      loadingAnalytics: true,
      error: null,
    });
    try {
      const params = buildFilterParams(get().filters);
      const { data } = await api.get(`/products/${productId}/analytics`, { params });
      if (get()._analyticsSeq !== seq) {
        return data;
      }
      set({
        analytics: data,
        analyticsProductId: productId,
        loadingAnalytics: false,
      });
      return data;
    } catch (err) {
      if (get()._analyticsSeq !== seq) {
        return null;
      }
      const message = getApiErrorMessage(err, 'Failed to load product analytics');
      set({ error: message, loadingAnalytics: false });
      throw new Error(message);
    }
  },

  fetchReviews: async (productId, { page = 1, limit = 50 } = {}) => {
    const seq = get()._reviewsSeq + 1;
    set({
      _reviewsSeq: seq,
      activeProductId: productId,
      loadingReviews: true,
      error: null,
    });
    try {
      const params = buildFilterParams(get().filters, { page, limit });
      const { data } = await api.get(`/products/${productId}/reviews`, { params });
      if (get()._reviewsSeq !== seq) {
        return data;
      }
      set({
        reviewsProductId: productId,
        reviewsData: {
          reviews: data.reviews || [],
          total: data.total || 0,
          page: data.page || page,
          limit: data.limit || limit,
        },
        loadingReviews: false,
      });
      return data;
    } catch (err) {
      if (get()._reviewsSeq !== seq) {
        return null;
      }
      const message = getApiErrorMessage(err, 'Failed to load reviews');
      set({ error: message, loadingReviews: false });
      throw new Error(message);
    }
  },
}));

export default useAnalyticsStore;
