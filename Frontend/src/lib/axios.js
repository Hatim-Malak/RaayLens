import axios from 'axios';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

/**
 * Shared Axios instance connected to the RaayLens Express backend.
 */
const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
  },
});

/**
 * Extract a clean user-readable error message from an Axios error.
 * @param {unknown} error
 * @param {string} [fallback='Something went wrong']
 * @returns {string}
 */
export function getApiErrorMessage(error, fallback = 'Something went wrong') {
  if (axios.isAxiosError(error)) {
    const serverError = error.response?.data?.error || error.response?.data?.detail;
    if (serverError) return String(serverError);
    if (error.code === 'ECONNABORTED') return 'Request timed out. Please try again.';
    if (!error.response) return 'Cannot reach RaayLens backend server.';
  }
  if (error instanceof Error && error.message) return error.message;
  return fallback;
}

export default api;
