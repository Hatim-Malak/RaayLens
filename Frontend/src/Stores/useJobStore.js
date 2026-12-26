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

function computeSafePercent(job) {
  const p = job?.progress || {};
  if (job?.status === 'completed') return 100;
  if (typeof p.percentComplete === 'number' && p.percentComplete > 0) {
    return Math.min(100, Math.max(0, p.percentComplete));
  }
  if (job?.stage === 'queued') return 5;
  if (job?.stage === 'collecting') return 18;
  if (job?.stage === 'analyzing') {
    const total = p.savedCount || p.totalTarget || 0;
    const done = (p.analyzedCount || 0) + (p.flaggedCount || 0);
    return total > 0 ? 40 + Math.round((done / total) * 55) : 45;
  }
  if (job?.stage === 'aggregating') return 96;
  return 0;
}

const useJobStore = create((set, get) => ({
  activeJob: null,
  polling: false,
  startingListingId: null,
  error: null,
  _timerId: null,
  _isFetching: false,

  stopPolling: () => {
    const timerId = get()._timerId;
    if (timerId !== null) {
      clearInterval(timerId);
    }
    set({ polling: false, _timerId: null, _isFetching: false });
  },

  fetchJobStatus: async (jobId, { onComplete } = {}) => {
    if (get()._isFetching) return null;
    set({ _isFetching: true });

    try {
      const { data } = await api.get(`/jobs/${jobId}`);
      const prev = get().activeJob;

      let nextPercent = computeSafePercent(data);
      if (
        prev &&
        prev.jobId === data.jobId &&
        data.status === 'active'
      ) {
        nextPercent = Math.max(computeSafePercent(prev), nextPercent);
      }

      const normalizedJob = {
        ...data,
        progress: {
          ...(data.progress || {}),
          percentComplete: nextPercent,
        },
      };

      set({ activeJob: normalizedJob, error: null, _isFetching: false });

      if (TERMINAL_STATUSES.has(data.status)) {
        get().stopPolling();
        if (typeof onComplete === 'function') {
          onComplete(normalizedJob);
        }
      }
      return normalizedJob;
    } catch (err) {
      const message = getApiErrorMessage(err, 'Failed to fetch job status');
      set({ error: message, _isFetching: false });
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

  triggerRefresh: async (listingId, { mode = 'next', onComplete } = {}) => {
    set({ startingListingId: listingId, error: null });
    try {
      const { data } = await api.post(`/listings/${listingId}/refresh`, { mode });
      const prev = get().activeJob;
      const keepExistingProgress = prev && prev.jobId === data.jobId && prev.progress;

      set({
        activeJob: keepExistingProgress
          ? { ...prev, status: data.status || prev.status, stage: data.stage || prev.stage }
          : {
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
