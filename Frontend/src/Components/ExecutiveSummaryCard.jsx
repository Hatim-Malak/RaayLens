import { AlertTriangle, ArrowRight, Sparkles } from 'lucide-react';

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
}) {
  if (!summary) return null;

  const badge = CONFIDENCE_STYLES[summary.sampleConfidence] || CONFIDENCE_STYLES.early;
  const { headline, topIssue, topStrength } = summary;

  return (
    <section className="rounded-xl border border-[#E4E7E4] bg-white p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="max-w-4xl">
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="text-base font-semibold text-[#141817]">Key Takeaways</h2>
            <span className={`rounded-md px-2 py-0.5 text-xs font-medium ${badge.classes}`}>
              {badge.label}
            </span>
          </div>
          <p className="mt-2 text-sm leading-relaxed text-[#2E3533]">{headline}</p>
        </div>
      </div>

      {(topIssue || topStrength) && (
        <div className="mt-4 grid grid-cols-1 gap-4 border-t border-[#ECEEEB] pt-4 md:grid-cols-2">
          {topIssue ? (
            <button
              type="button"
              onClick={() => onSelectIssue?.(topIssue.feature)}
              className="group flex items-start justify-between gap-3 rounded-lg border border-[#F3C5C1] bg-[#FDF4F3] p-4 text-left transition hover:border-[#E59890]"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-[#B42318]">
                  <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                  Top issue to fix
                </div>
                <p className="mt-1 text-sm font-semibold capitalize text-[#141817]">
                  {topIssue.feature}{' '}
                  <span className="tabular-nums font-normal text-[#4B5553]">
                    ({topIssue.complaintCount} complaint{topIssue.complaintCount === 1 ? '' : 's'} ·{' '}
                    {Math.round(topIssue.sharePct || 0)}%)
                  </span>
                </p>
                {topIssue.topQuote && (
                  <p className="mt-1 line-clamp-2 text-xs text-[#5A6260]">
                    &ldquo;{topIssue.topQuote}&rdquo;
                  </p>
                )}
              </div>
              <ArrowRight className="mt-1 h-4 w-4 shrink-0 text-[#B42318] transition group-hover:translate-x-0.5" />
            </button>
          ) : (
            <div className="rounded-lg border border-[#ECEEEB] bg-[#F9FAF9] p-4 text-xs text-[#5A6260]">
              No recurring negative issue detected in the current filter.
            </div>
          )}

          {topStrength ? (
            <button
              type="button"
              onClick={() => onSelectStrength?.(topStrength.feature)}
              className="group flex items-start justify-between gap-3 rounded-lg border border-[#BDE3CB] bg-[#F2FAF5] p-4 text-left transition hover:border-[#7AC496]"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-[#146C3B]">
                  <Sparkles className="h-3.5 w-3.5 shrink-0" />
                  Strongest selling point
                </div>
                <p className="mt-1 text-sm font-semibold capitalize text-[#141817]">
                  {topStrength.feature}{' '}
                  <span className="tabular-nums font-normal text-[#4B5553]">
                    ({topStrength.praiseCount} praise{topStrength.praiseCount === 1 ? '' : 's'} ·{' '}
                    {Math.round(topStrength.sharePct || 0)}%)
                  </span>
                </p>
                {topStrength.topQuote && (
                  <p className="mt-1 line-clamp-2 text-xs text-[#5A6260]">
                    &ldquo;{topStrength.topQuote}&rdquo;
                  </p>
                )}
              </div>
              <ArrowRight className="mt-1 h-4 w-4 shrink-0 text-[#146C3B] transition group-hover:translate-x-0.5" />
            </button>
          ) : (
            <div className="rounded-lg border border-[#ECEEEB] bg-[#F9FAF9] p-4 text-xs text-[#5A6260]">
              No positive feature highlights yet in the current filter.
            </div>
          )}
        </div>
      )}
    </section>
  );
}
