import { create } from 'zustand';
import api, { getApiErrorMessage } from '../lib/axios';

const useProductStore = create((set, get) => ({
  products: [],
  health: null,
  loading: false,
  submitting: false,
  error: null,

  fetchHealth: async () => {
    try {
      const { data } = await api.get('/health');
      set({ health: data });
      return data;
    } catch {
      set({
        health: {
          status: 'degraded',
          backend: 'unreachable',
          database: 'disconnected',
          pythonService: 'unreachable',
        },
      });
      return null;
    }
  },

  fetchProducts: async () => {
    set({ loading: true, error: null });
    try {
      const { data } = await api.get('/products');
      set({ products: data.products || [], loading: false });
      return data.products || [];
    } catch (err) {
      const message = getApiErrorMessage(err, 'Failed to load products');
      set({ error: message, loading: false });
      throw new Error(message);
    }
  },

  createProduct: async (payload) => {
    set({ submitting: true, error: null });
    try {
      const { data } = await api.post('/products', payload);
      await get().fetchProducts();
      set({ submitting: false });
      return data;
    } catch (err) {
      const message = getApiErrorMessage(err, 'Failed to save product');
      set({ error: message, submitting: false });
      throw new Error(message);
    }
  },

  getProductById: (productId) => {
    return get().products.find((p) => p.productId === productId) || null;
  },
}));

export default useProductStore;
