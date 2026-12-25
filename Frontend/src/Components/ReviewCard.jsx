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
    <article className="py-5 first:pt-0 last:pb-0">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2.5">
          {review.rating !== null && review.rating !== undefined && (
            <span className="tabular-nums inline-flex items-center gap-1 text-sm font-semibold text-[#141817]">
              <Star className="h-3.5 w-3.5 fill-[#D97706] text-[#D97706]" />
              {review.rating}
            </span>
          )}
          {review.store && (
            <span className="text-xs font-semibold uppercase tracking-wide text-[#5A6260]">
              {review.store}
            </span>
          )}
          <span className="text-xs text-[#68726F]">{formatReviewDate(review.reviewDate)}</span>
          {overall ? (
            <StatusBadge status={overall} />
          ) : (
            <StatusBadge status={review.analysisStatus} />
          )}
        </div>

        {review.externalReviewId && (
          <span className="font-mono text-[11px] text-[#8A9390]">#{review.externalReviewId}</span>
        )}
      </div>

      <p className="mt-2.5 max-w-[68ch] whitespace-pre-line text-[15px] leading-relaxed text-[#141817]">
        {review.text}
      </p>

      {features.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-2">
          {features.map((feat, idx) => (
            <span
              key={`${feat.name}-${idx}`}
              className="inline-flex items-center gap-1.5 rounded-md bg-[#F6F7F5] px-2.5 py-1 text-xs text-[#2E3533]"
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  feat.sentiment === 'negative'
                    ? 'bg-[#C93B2B]'
                    : feat.sentiment === 'positive'
                      ? 'bg-[#15803D]'
                      : 'bg-[#D97706]'
                }`}
              />
              <span className="font-semibold capitalize">{feat.name}</span>
              {feat.excerpt && (
                <span className="text-[#5A6260]">— &ldquo;{feat.excerpt}&rdquo;</span>
              )}
            </span>
          ))}
        </div>
      )}

      {featureRequests.length > 0 && (
        <p className="mt-2 text-xs text-[#0D6E6E]">
          <span className="font-semibold">Requested:</span> {featureRequests.join(', ')}
        </p>
      )}
    </article>
  );
}
