import { ArrowRight, Sparks, WarningTriangle } from 'iconoir-react';

const CONFIDENCE_STYLES = {
  early: {
    label: 'Early signal',
    classes: 'bg-[#FEF3C7] text-[#92400E]',
  },
  growing: {
    label: 'Growing sample',
    classes: 'bg-[#E8F3F3] text-[#0D6E6E]',
  },
  solid: {
    label: 'Solid sample',
    classes: 'bg-[#E6F4EC] text-[#146C3B]',
  },
};

export default function ExecutiveSummaryCard({
  summary,
  onSelectIssue,
  onSelectStrength,
  embedded = true,
}) {
  if (!summary) return null;

  const badge = CONFIDENCE_STYLES[summary.sampleConfidence] || CONFIDENCE_STYLES.early;
  const { headline, topIssue, topStrength } = summary;

  const content = (
    <div className="grid grid-cols-1 divide-y divide-[#ECEEEB] lg:grid-cols-12 lg:divide-x lg:divide-y-0">
      <div className="pb-4 lg:col-span-5 lg:pb-0 lg:pr-6">
        <div className="flex flex-wrap items-center gap-2.5">
          <h2 className="text-base font-semibold text-[#141817]">Key Takeaways</h2>
          <span className={`rounded-md px-2.5 py-0.5 text-xs font-semibold ${badge.classes}`}>
            {badge.label}
          </span>
        </div>
        <p className="mt-2 text-[15px] leading-relaxed text-[#2E3533]">{headline}</p>
      </div>

      <div className="py-4 lg:col-span-3 lg:px-5 lg:py-0">
        {topIssue ? (
          <button
            type="button"
            onClick={() => onSelectIssue?.(topIssue.feature)}
            className="group -m-2 flex w-[calc(100%+1rem)] items-start justify-between gap-2.5 rounded-lg p-2 text-left transition hover:bg-[#F8FAF9]"
          >
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-[13px] font-semibold text-[#B42318]">
                <WarningTriangle className="h-4 w-4 shrink-0" />
                Top issue to fix
              </div>
              <p className="mt-1 text-[15px] font-semibold capitalize text-[#141817]">
                {topIssue.feature}{' '}
                <span className="tabular-nums font-normal text-[#4B5553]">
                  ({topIssue.complaintCount} · {Math.round(topIssue.sharePct || 0)}%)
                </span>
              </p>
              {topIssue.topQuote && (
                <p className="mt-1 line-clamp-2 text-[13.5px] leading-snug text-[#4B5553]">
                  &ldquo;{topIssue.topQuote}&rdquo;
                </p>
              )}
            </div>
            <ArrowRight className="mt-1 h-4 w-4 shrink-0 text-[#B42318] transition group-hover:translate-x-0.5" />
          </button>
        ) : (
          <div className="text-xs text-[#5A6260]">
            <div className="font-semibold text-[#4B5553]">Top issue to fix</div>
            <p className="mt-1">No recurring negative issue detected in this filter.</p>
          </div>
        )}
      </div>

      <div className="pt-4 lg:col-span-4 lg:pl-5 lg:pt-0">
        {topStrength ? (
          <button
            type="button"
            onClick={() => onSelectStrength?.(topStrength.feature)}
            className="group -m-2 flex w-[calc(100%+1rem)] items-start justify-between gap-2.5 rounded-lg p-2 text-left transition hover:bg-[#F8FAF9]"
          >
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-[13px] font-semibold text-[#146C3B]">
                <Sparks className="h-4 w-4 shrink-0" />
                Strongest selling point
              </div>
              <p className="mt-1 text-[15px] font-semibold capitalize text-[#141817]">
                {topStrength.feature}{' '}
                <span className="tabular-nums font-normal text-[#4B5553]">
                  ({topStrength.praiseCount} · {Math.round(topStrength.sharePct || 0)}%)
                </span>
              </p>
              {topStrength.topQuote && (
                <p className="mt-1 line-clamp-2 text-[13.5px] leading-snug text-[#4B5553]">
                  &ldquo;{topStrength.topQuote}&rdquo;
                </p>
              )}
            </div>
            <ArrowRight className="mt-1 h-4 w-4 shrink-0 text-[#146C3B] transition group-hover:translate-x-0.5" />
          </button>
        ) : (
          <div className="text-xs text-[#5A6260]">
            <div className="font-semibold text-[#4B5553]">Strongest selling point</div>
            <p className="mt-1">No positive feature highlights yet in this filter.</p>
          </div>
        )}
      </div>
    </div>
  );

  if (embedded) {
    return <div className="px-5 py-4 sm:px-6">{content}</div>;
  }

  return (
    <section className="rounded-xl border border-[#E4E7E4] bg-white p-5 sm:p-6">
      {content}
    </section>
  );
}
