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
  analytics: null,
  reviewsData: {
    reviews: [],
    total: 0,
    page: 1,
    limit: 20,
  },
  filters: { ...DEFAULT_FILTERS },
  loadingAnalytics: false,
  loadingReviews: false,
  error: null,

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
    set({ loadingAnalytics: true, error: null });
    try {
      const params = buildFilterParams(get().filters);
      const { data } = await api.get(`/products/${productId}/analytics`, { params });
      set({ analytics: data, loadingAnalytics: false });
      return data;
    } catch (err) {
      const message = getApiErrorMessage(err, 'Failed to load product analytics');
      set({ error: message, loadingAnalytics: false });
      throw new Error(message);
    }
  },

  fetchReviews: async (productId, { page = 1, limit = 20 } = {}) => {
    set({ loadingReviews: true, error: null });
    try {
      const params = buildFilterParams(get().filters, { page, limit });
      const { data } = await api.get(`/products/${productId}/reviews`, { params });
      set({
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
      const message = getApiErrorMessage(err, 'Failed to load reviews');
      set({ error: message, loadingReviews: false });
      throw new Error(message);
    }
  },
}));

export default useAnalyticsStore;
