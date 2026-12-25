import { AlertTriangle, CheckCircle2, Loader2, RefreshCw, X } from 'lucide-react';
import StatusBadge from './StatusBadge';

export default function JobProgressBanner({ job, polling, onRetry, onDismiss }) {
  if (!job) return null;

  const progress = job.progress || {};
  const isActive = job.status === 'active';
  const isCompleted = job.status === 'completed';
  const isRestricted = job.status === 'restricted' || job.status === 'failed';

  return (
    <div
      className={`rounded-xl border p-4 shadow-sm ${
        isRestricted
          ? 'border-rose-200 bg-rose-50/70'
          : isCompleted
            ? 'border-emerald-200 bg-emerald-50/70'
            : 'border-indigo-200 bg-indigo-50/70'
      }`}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          {isActive ? (
            <Loader2 className="mt-0.5 h-5 w-5 animate-spin text-indigo-600" />
          ) : isCompleted ? (
            <CheckCircle2 className="mt-0.5 h-5 w-5 text-emerald-600" />
          ) : (
            <AlertTriangle className="mt-0.5 h-5 w-5 text-rose-600" />
          )}

          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-semibold text-slate-900">
                Background Job Status
              </span>
              <StatusBadge status={job.status} />
              <span className="text-xs text-slate-500">Stage: {job.stage}</span>
              {polling && (
                <span className="text-xs font-medium text-indigo-600">
                  Polling every 5s...
                </span>
              )}
            </div>

            <div className="mt-1.5 flex flex-wrap gap-3 text-xs text-slate-700">
              <span>Saved: <strong>{progress.savedCount ?? 0}</strong></span>
              <span>Analyzed: <strong>{progress.analyzedCount ?? 0}</strong></span>
              <span>Pending: <strong>{progress.pendingCount ?? 0}</strong></span>
              <span>Flagged: <strong>{progress.flaggedCount ?? 0}</strong></span>
              <span>
                Batches done: <strong>{(job.completedBatchIds || []).length}</strong>
              </span>
            </div>

            {job.failureReason && (
              <p className="mt-2 text-xs font-medium text-rose-700">
                {job.failureReason}
              </p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2">
          {!isActive && job.listingId && job.status !== 'completed' && (
            <button
              type="button"
              onClick={() => onRetry(job.listingId)}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Retry
            </button>
          )}
          {!isActive && (
            <button
              type="button"
              onClick={onDismiss}
              aria-label="Dismiss status banner"
              className="rounded-md p-1 text-slate-400 hover:bg-white hover:text-slate-600"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
