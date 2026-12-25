import { create } from 'zustand';
import api, { getApiErrorMessage } from '../lib/axios';

const TERMINAL_STATUSES = new Set([
  'completed',
  'partial',
  'restricted',
  'paused',
  'interrupted',
  'failed',
]);

const POLL_INTERVAL_MS = 2500;

const useJobStore = create((set, get) => ({
  activeJob: null,
  polling: false,
  startingListingId: null,
  error: null,
  _timerId: null,

  stopPolling: () => {
    const timerId = get()._timerId;
    if (timerId !== null) {
      clearInterval(timerId);
    }
    set({ polling: false, _timerId: null });
  },

  fetchJobStatus: async (jobId, { onComplete } = {}) => {
    try {
      const { data } = await api.get(`/jobs/${jobId}`);
      set({ activeJob: data, error: null });

      if (TERMINAL_STATUSES.has(data.status)) {
        get().stopPolling();
        if (typeof onComplete === 'function') {
          onComplete(data);
        }
      }
      return data;
    } catch (err) {
      const message = getApiErrorMessage(err, 'Failed to fetch job status');
      set({ error: message });
      get().stopPolling();
      return null;
    }
  },

  startPollingJob: (jobId, { onComplete } = {}) => {
    get().stopPolling();
    set({ polling: true, error: null });

    const timerId = setInterval(() => {
      get().fetchJobStatus(jobId, { onComplete });
    }, POLL_INTERVAL_MS);

    set({ _timerId: timerId });
    get().fetchJobStatus(jobId, { onComplete });
  },

  triggerRefresh: async (listingId, { onComplete } = {}) => {
    set({ startingListingId: listingId, error: null });
    try {
      const { data } = await api.post(`/listings/${listingId}/refresh`);
      set({
        activeJob: {
          jobId: data.jobId,
          listingId: data.listingId,
          productId: data.productId || null,
          status: data.status || 'active',
          stage: data.stage || 'queued',
          progress: {
            savedCount: 0,
            analyzedCount: 0,
            pendingCount: 0,
            flaggedCount: 0,
            totalTarget: 0,
            pagesVisited: 0,
            maxPages: 0,
            scrapedCount: 0,
            percentComplete: 5,
            estimatedRemainingSeconds: null,
          },
          completedBatchIds: [],
          failureReason: null,
        },
        startingListingId: null,
      });

      get().startPollingJob(data.jobId, { onComplete });
      return data;
    } catch (err) {
      const message = getApiErrorMessage(err, 'Failed to start collection job');
      set({ error: message, startingListingId: null });
      throw new Error(message);
    }
  },

  clearJob: () => {
    get().stopPolling();
    set({ activeJob: null, error: null });
  },
}));

export default useJobStore;
