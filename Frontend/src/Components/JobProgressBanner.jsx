import { useEffect, useState } from 'react';
import { CheckCircle, Clock, Refresh, RefreshDouble, WarningCircle, Xmark } from 'iconoir-react';
import StatusBadge from './StatusBadge';

const STAGE_TEXT = {
  queued: 'Starting collection job...',
  collecting: 'Opening store page and collecting reviews...',
  analyzing: 'Reading reviews with AI in small batches...',
  aggregating: 'Counting complaints and building summary...',
  completed: 'Finished collecting and reading reviews.',
  partial: 'Saved partial reviews before the site stopped access.',
  restricted: 'Store blocked automated access. Scraping stopped safely.',
  paused: 'Paused due to API rate limit.',
  interrupted: 'Paused before finishing all batches.',
  failed: 'Could not complete this run.',
};

function formatDuration(totalSeconds) {
  if (totalSeconds === null || totalSeconds === undefined) return null;
  const secs = Math.max(0, Math.round(totalSeconds));
  if (secs < 60) return `${secs}s`;
  const mins = Math.floor(secs / 60);
  const rem = secs % 60;
  return rem > 0 ? `${mins}m ${rem}s` : `${mins}m`;
}

function getPercent(job) {
  const p = job?.progress || {};
  if (job?.status === 'completed') return 100;
  if (typeof p.percentComplete === 'number' && p.percentComplete > 0) {
    return Math.min(100, Math.max(0, p.percentComplete));
  }
  if (job?.stage === 'queued') return 5;
  if (job?.stage === 'collecting') return 20;
  if (job?.stage === 'analyzing') {
    const total = p.savedCount || p.totalTarget || 0;
    const done = p.analyzedCount || 0;
    return total > 0 ? 40 + Math.round((done / total) * 55) : 50;
  }
  if (job?.stage === 'aggregating') return 96;
  return 0;
}

export default function JobProgressBanner({ job, onRetry, onDismiss }) {
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [autoResumeLeft, setAutoResumeLeft] = useState(null);

  const isActive = job?.status === 'active';
  const startedAt = job?.startedAt;
  const retryAfter = job?.retryAfter;
  const jobStatus = job?.status;
  const jobListingId = job?.listingId;
  const jobFailureReason = job?.failureReason || '';

  useEffect(() => {
    if (!isActive) return;

    const startMs = startedAt ? new Date(startedAt).getTime() : Date.now();
    const updateTick = () => {
      const diff = Math.max(0, Math.floor((Date.now() - startMs) / 1000));
      setElapsedSeconds(diff);
    };
    updateTick();

    const id = setInterval(updateTick, 1000);
    return () => clearInterval(id);
  }, [isActive, startedAt]);

  // Safety net: if a run ever ends in `paused` with a short non-daily retryAfter, auto-resume cleanly.
  useEffect(() => {
    const isDailyQuota = jobFailureReason.toLowerCase().includes('daily');
    if (jobStatus !== 'paused' || isDailyQuota || !retryAfter || !jobListingId || !onRetry) {
      setAutoResumeLeft(null);
      return;
    }

    const targetMs = new Date(retryAfter).getTime();
    const diffSec = Math.ceil((targetMs - Date.now()) / 1000);
    if (!Number.isFinite(diffSec) || diffSec > 90) {
      setAutoResumeLeft(null);
      return;
    }

    let triggered = false;
    const tick = () => {
      const rem = Math.max(0, Math.ceil((targetMs - Date.now()) / 1000));
      setAutoResumeLeft(rem);
      if (rem <= 0 && !triggered) {
        triggered = true;
        onRetry(jobListingId, 'next');
      }
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [jobStatus, retryAfter, jobListingId, jobFailureReason, onRetry]);

  if (!job) return null;

  const progress = job.progress || {};
  const isCompleted = job.status === 'completed';
  const isProblem = job.status === 'restricted' || job.status === 'failed';
  const isPaused = job.status === 'paused' || job.status === 'interrupted' || job.status === 'partial';

  const percent = getPercent(job);
  const etaText = formatDuration(progress.estimatedRemainingSeconds);
  const elapsedText = formatDuration(elapsedSeconds);

  const stageLabel = STAGE_TEXT[job.stage] || STAGE_TEXT[job.status] || 'Working...';

  const barFillColor = isProblem
    ? 'bg-[#B42318]'
    : isCompleted
      ? 'bg-[#15803D]'
      : isPaused
        ? 'bg-[#D97706]'
        : 'bg-[#0D6E6E]';

  const stepIndex =
    job.stage === 'queued' || job.stage === 'collecting'
      ? 1
      : job.stage === 'analyzing'
        ? 2
        : 3;

  return (
    <div
      className={`rounded-xl border px-5 py-4 ${
        isProblem
          ? 'border-[#F3C5C1] bg-[#FDF4F3]'
          : isCompleted
            ? 'border-[#BDE3CB] bg-[#F2FAF5]'
            : 'border-[#C5DFDF] bg-white'
      }`}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          {isActive ? (
            <Refresh className="mt-0.5 h-4 w-4 shrink-0 animate-spin text-[#0D6E6E]" strokeWidth={2} />
          ) : isCompleted ? (
            <CheckCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#146C3B]" strokeWidth={2} />
          ) : (
            <WarningCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#B42318]" strokeWidth={2} />
          )}

          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[15px] font-semibold text-[#141817]">{stageLabel}</span>
              <StatusBadge status={job.status} />
            </div>

            <p className="tabular-nums mt-1 text-[13px] text-[#4B5553]">
              {progress.pagesVisited > 0 && `Page ${progress.pagesVisited} · `}
              {progress.scrapedCount > 0 && `${progress.scrapedCount} scraped · `}
              {progress.savedCount ?? 0} saved · {progress.analyzedCount ?? 0} analyzed
              {(progress.pendingCount ?? 0) > 0 ? ` · ${progress.pendingCount} remaining` : ''}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="text-right">
            <span className="tabular-nums text-sm font-bold text-[#141817]">{percent}%</span>
            {isActive && (
              <div className="tabular-nums flex items-center justify-end gap-1 text-[11px] text-[#5A6260]">
                <Clock className="h-3 w-3" strokeWidth={1.8} />
                {etaText ? (
                  <span>~{etaText} left</span>
                ) : (
                  <span>Estimating ({elapsedText} elapsed)</span>
                )}
              </div>
            )}
          </div>

          {!isActive && job.listingId && job.status !== 'completed' && (
            <button
              type="button"
              onClick={() => onRetry(job.listingId)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#D4D8D4] bg-white px-3 py-1.5 text-xs font-semibold text-[#141817] hover:bg-[#F6F7F5]"
            >
              <RefreshDouble className="h-3.5 w-3.5" strokeWidth={1.8} />
              Try again
            </button>
          )}
          {!isActive && (
            <button
              type="button"
              onClick={onDismiss}
              aria-label="Dismiss update"
              className="rounded-lg p-1 text-[#5A6260] hover:bg-[#F2F4F2] hover:text-[#141817]"
            >
              <Xmark className="h-4 w-4" strokeWidth={1.8} />
            </button>
          )}
        </div>
      </div>

      <div
        className="mt-3 h-2 w-full overflow-hidden rounded-full bg-[#E4E7E4]"
        role="progressbar"
        aria-valuenow={percent}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <div
          className={`h-full rounded-full transition-all duration-500 ease-out ${barFillColor}`}
          style={{ width: `${percent}%` }}
        />
      </div>

      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
        <span
          className={
            stepIndex === 1 && isActive
              ? 'font-semibold text-[#0D6E6E]'
              : stepIndex > 1 || isCompleted
                ? 'font-medium text-[#146C3B]'
                : 'text-[#68726F]'
          }
        >
          1. Collecting reviews
          {progress.pagesVisited > 0 ? ` (${progress.pagesVisited} page${progress.pagesVisited === 1 ? '' : 's'})` : ''}
        </span>
        <span
          className={
            stepIndex === 2 && isActive
              ? 'font-semibold text-[#0D6E6E]'
              : stepIndex > 2 || isCompleted
                ? 'font-medium text-[#146C3B]'
                : 'text-[#68726F]'
          }
        >
          2. AI reading
          {(progress.savedCount ?? 0) > 0
            ? ` (${progress.analyzedCount ?? 0}/${progress.savedCount})`
            : ''}
        </span>
        <span
          className={
            stepIndex === 3 && isActive
              ? 'font-semibold text-[#0D6E6E]'
              : isCompleted
                ? 'font-medium text-[#146C3B]'
                : 'text-[#68726F]'
          }
        >
          3. Summary ready
        </span>
      </div>

      {job.failureReason && (
        <p className={`mt-2.5 text-[13px] font-medium ${isActive ? 'text-[#92400E]' : 'text-[#B42318]'}`}>
          {job.failureReason}
          {autoResumeLeft !== null && autoResumeLeft > 0
            ? ` Auto-resuming in ${autoResumeLeft}s...`
            : ''}
        </p>
      )}
    </div>
  );
}
