import { StarSolid } from 'iconoir-react';

export default function RatingDistributionCard({
  ratingDistribution,
  sampleRating,
  onSelectRating,
}) {
  const counts = ratingDistribution?.counts || [
    { stars: 5, count: 0, sharePct: 0 },
    { stars: 4, count: 0, sharePct: 0 },
    { stars: 3, count: 0, sharePct: 0 },
    { stars: 2, count: 0, sharePct: 0 },
    { stars: 1, count: 0, sharePct: 0 },
  ];
  const ratingCount = sampleRating?.ratingCount ?? 0;

  return (
    <section className="flex h-full flex-col rounded-xl border border-[#E4E7E4] bg-white p-5 sm:p-6">
      <div className="flex items-baseline justify-between gap-2 border-b border-[#ECEEEB] pb-4">
        <div>
          <h2 className="text-[17px] font-semibold text-[#141817]">Star rating breakdown</h2>
          <p className="mt-0.5 text-[13px] text-[#4B5553]">
            Click any star level to inspect those reviews.
          </p>
        </div>
        <span className="tabular-nums text-[13px] font-medium text-[#4B5553]">
          {ratingCount} rated
        </span>
      </div>

      {ratingCount === 0 ? (
        <div className="flex flex-1 items-center justify-center py-10 text-center text-sm text-[#5A6260]">
          No star ratings in this sample yet.
        </div>
      ) : (
        <div className="mt-4 flex flex-1 flex-col justify-between space-y-4">
          <div className="space-y-2.5">
            {counts.map((row) => {
              const barColor =
                row.stars >= 4
                  ? 'bg-[#15803D]'
                  : row.stars === 3
                    ? 'bg-[#D97706]'
                    : 'bg-[#C93B2B]';
              return (
                <button
                  key={row.stars}
                  type="button"
                  disabled={row.count === 0}
                  onClick={() => row.count > 0 && onSelectRating?.(String(row.stars))}
                  className="group flex w-full items-center gap-3 rounded-lg px-1.5 py-1 text-left transition hover:bg-[#F6F7F5] disabled:cursor-default disabled:hover:bg-transparent"
                >
                  <span className="tabular-nums inline-flex w-11 shrink-0 items-center gap-1 text-[13px] font-semibold text-[#141817]">
                    {row.stars}
                    <StarSolid className="h-3.5 w-3.5 text-[#D97706]" />
                  </span>

                  <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-[#ECEEEB]">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${barColor}`}
                      style={{ width: `${row.sharePct}%` }}
                    />
                  </div>

                  <span className="tabular-nums w-24 shrink-0 text-right text-[13px] text-[#4B5553]">
                    <strong className="font-semibold text-[#141817]">{row.count}</strong> (
                    {Math.round(row.sharePct)}%)
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#ECEEEB] pt-3 text-[13px]">
            <span className="text-[#146C3B]">
              4–5★ Promoters:{' '}
              <strong className="tabular-nums">
                {sampleRating?.promoterSharePct !== null && sampleRating?.promoterSharePct !== undefined
                  ? `${Math.round(sampleRating.promoterSharePct)}%`
                  : 'N/A'}
              </strong>
            </span>
            <span className="text-[#B42318]">
              1–2★ Critical risk:{' '}
              <strong className="tabular-nums">
                {sampleRating?.criticalSharePct !== null && sampleRating?.criticalSharePct !== undefined
                  ? `${Math.round(sampleRating.criticalSharePct)}%`
                  : 'N/A'}
              </strong>
            </span>
          </div>
        </div>
      )}
    </section>
  );
}
