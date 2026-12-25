import { Star } from 'lucide-react';
import StatusBadge from './StatusBadge';

function formatReviewDate(value) {
  if (!value) return 'No date';
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? 'No date' : d.toLocaleDateString();
}

export default function ReviewCard({ review }) {
  const features = review.labels?.features || [];
  const overall = review.labels?.overallSentiment;
  const featureRequests = review.labels?.featureRequests || [];

  return (
    <article className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          {review.store && (
            <span className="rounded bg-slate-900 px-2 py-0.5 text-[11px] font-bold uppercase text-white">
              {review.store}
            </span>
          )}
          {review.externalReviewId && (
            <span className="font-mono text-xs text-slate-500">#{review.externalReviewId}</span>
          )}
          {overall ? (
            <StatusBadge status={overall} />
          ) : (
            <StatusBadge status={review.analysisStatus} />
          )}
          {review.uncertainMatch && (
            <span className="rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-700">
              No stable ID
            </span>
          )}
        </div>

        <div className="flex items-center gap-3 text-xs text-slate-500">
          <span className="inline-flex items-center gap-1 font-semibold text-amber-600">
            <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-500" />
            {review.rating !== null && review.rating !== undefined ? review.rating : 'N/A'}
          </span>
          <span>{formatReviewDate(review.reviewDate)}</span>
        </div>
      </div>

      <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-slate-800">
        {review.text}
      </p>

      {features.length > 0 && (
        <div className="mt-4 space-y-2 border-t border-slate-100 pt-3">
          <div className="flex flex-wrap gap-2">
            {features.map((feat, idx) => (
              <div
                key={`${feat.name}-${idx}`}
                className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs"
              >
                <span className="font-semibold capitalize text-slate-800">{feat.name}</span>
                <StatusBadge status={feat.sentiment} />
                {feat.excerpt && (
                  <span className="italic text-slate-600">"{feat.excerpt}"</span>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {featureRequests.length > 0 && (
        <div className="mt-2 text-xs text-indigo-700">
          <span className="font-semibold">Requested:</span> {featureRequests.join(', ')}
        </div>
      )}
    </article>
  );
}
