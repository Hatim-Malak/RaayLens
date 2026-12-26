import { useState } from 'react';
import { ArrowRight, NavArrowDown, NavArrowUp } from 'iconoir-react';

function formatFeatureLabel(feature) {
  if (!feature) return 'General issue';
  if (feature.toLowerCase() === 'other') return 'Other issues';
  return feature;
}

const DEFAULT_VISIBLE_TOPICS = 8;

export default function ComplaintBarChart({
  features = [],
  totalAnalyzed = 0,
  isAnalyzing = false,
  onSelectFeature,
}) {
  const [topicFilter, setTopicFilter] = useState('all'); // all | complaints | praised
  const [showAll, setShowAll] = useState(false);

  const denom = Math.max(totalAnalyzed, 1);

  const allRows = features
    .map((f) => {
      const complaintCount = f.complaintCount || 0;
      const neutralCount = f.neutralCount || 0;
      const praiseCount = f.praiseCount || 0;
      const mentionTotal = complaintCount + neutralCount + praiseCount;
      const barTotalPct = Math.min(100, Math.round((mentionTotal / denom) * 100));
      const sharePct = totalAnalyzed > 0 ? Math.round((complaintCount / totalAnalyzed) * 100) : 0;
      const praisePct = totalAnalyzed > 0 ? Math.round((praiseCount / totalAnalyzed) * 100) : 0;

      return {
        feature: f.feature,
        displayName: formatFeatureLabel(f.feature),
        complaintCount,
        neutralCount,
        praiseCount,
        mentionTotal,
        barTotalPct,
        complaintSegPct: mentionTotal > 0 ? (complaintCount / mentionTotal) * 100 : 0,
        neutralSegPct: mentionTotal > 0 ? (neutralCount / mentionTotal) * 100 : 0,
        praiseSegPct: mentionTotal > 0 ? (praiseCount / mentionTotal) * 100 : 0,
        netScore: f.netScore ?? praiseCount - complaintCount,
        sampleReasons: f.sampleReasons || [],
        samplePraises: f.samplePraises || [],
        sharePct,
        praisePct,
      };
    })
    .filter((row) => row.mentionTotal > 0);

  const complaintTopicCount = allRows.filter((r) => r.complaintCount > 0).length;
  const praisedTopicCount = allRows.filter((r) => r.praiseCount > 0).length;

  const filteredRows = allRows.filter((row) => {
    if (topicFilter === 'complaints') return row.complaintCount > 0;
    if (topicFilter === 'praised') return row.praiseCount > 0;
    return true;
  });

  const visibleRows = showAll ? filteredRows : filteredRows.slice(0, DEFAULT_VISIBLE_TOPICS);
  const hiddenCount = Math.max(0, filteredRows.length - visibleRows.length);

  return (
    <section className="rounded-xl border border-[#E4E7E4] bg-white p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#ECEEEB] pb-4">
        <div>
          <h2 className="text-[17px] font-semibold text-[#141817]">
            Topic breakdown: complaints vs. praise
          </h2>
          <p className="mt-0.5 text-[13px] text-[#4B5553]">
            Click any topic to read the customer reviews behind that score.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {allRows.length > 0 && (
            <div className="inline-flex rounded-lg border border-[#D4D8D4] bg-[#F8FAF9] p-0.5 text-[13px]">
              <button
                type="button"
                onClick={() => setTopicFilter('all')}
                className={`rounded-md px-2.5 py-1 font-medium transition ${
                  topicFilter === 'all'
                    ? 'bg-white text-[#0A4D4D] shadow-xs font-semibold'
                    : 'text-[#4B5553] hover:text-[#141817]'
                }`}
              >
                All ({allRows.length})
              </button>
              <button
                type="button"
                onClick={() => setTopicFilter('complaints')}
                className={`rounded-md px-2.5 py-1 font-medium transition ${
                  topicFilter === 'complaints'
                    ? 'bg-white text-[#B42318] shadow-xs font-semibold'
                    : 'text-[#4B5553] hover:text-[#141817]'
                }`}
              >
                Complaints ({complaintTopicCount})
              </button>
              <button
                type="button"
                onClick={() => setTopicFilter('praised')}
                className={`rounded-md px-2.5 py-1 font-medium transition ${
                  topicFilter === 'praised'
                    ? 'bg-white text-[#146C3B] shadow-xs font-semibold'
                    : 'text-[#4B5553] hover:text-[#141817]'
                }`}
              >
                Praised ({praisedTopicCount})
              </button>
            </div>
          )}

          <div className="hidden items-center gap-3 border-l border-[#E4E7E4] pl-3 text-[13px] text-[#4B5553] sm:flex">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-[#C93B2B]" />
              Complaints
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-[#D97706]" />
              Mixed
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-[#15803D]" />
              Praises
            </span>
            <span className="tabular-nums font-medium">{totalAnalyzed} read</span>
          </div>
        </div>
      </div>

      {totalAnalyzed === 0 || allRows.length === 0 ? (
        <div className="py-10 text-center text-sm text-[#5A6260]">
          {isAnalyzing ? (
            'Collecting and reading reviews now — topic breakdown will appear here automatically.'
          ) : (
            <span>
              No analyzed topics yet. Click <strong>Scrape &amp; Analyze</strong> above to scan
              reviews.
            </span>
          )}
        </div>
      ) : filteredRows.length === 0 ? (
        <div className="py-8 text-center text-sm text-[#5A6260]">
          No topics match this filter.
        </div>
      ) : (
        <>
          <div className="mt-2 grid grid-cols-1 gap-x-8 md:grid-cols-2">
            {visibleRows.map((item) => {
              const netLabel = item.netScore > 0 ? `+${item.netScore}` : String(item.netScore);
              const netColor =
                item.netScore > 0
                  ? 'bg-[#E6F4EC] text-[#146C3B]'
                  : item.netScore < 0
                    ? 'bg-[#FDECEC] text-[#B42318]'
                    : 'bg-[#ECEEEB] text-[#4B5553]';

              return (
                <button
                  key={item.feature}
                  type="button"
                  onClick={() => onSelectFeature?.(item.feature)}
                  className="group flex w-full flex-col gap-2 border-b border-[#ECEEEB] px-2 py-3.5 text-left transition hover:bg-[#F8FAF9]"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="text-[15px] font-semibold capitalize text-[#141817]">
                        {item.displayName}
                      </span>
                      <span
                        className={`tabular-nums rounded px-2 py-0.5 text-xs font-semibold ${netColor}`}
                      >
                        Net {netLabel}
                      </span>
                    </div>

                    <div className="flex items-center gap-2.5 text-[13px]">
                      <span className="tabular-nums font-medium text-[#B42318]">
                        {item.complaintCount} complaint{item.complaintCount === 1 ? '' : 's'} (
                        {item.sharePct}%)
                      </span>
                      {item.neutralCount > 0 && (
                        <>
                          <span className="text-[#D4D8D4]">·</span>
                          <span className="tabular-nums font-medium text-[#92400E]">
                            {item.neutralCount} mixed
                          </span>
                        </>
                      )}
                      <span className="text-[#D4D8D4]">·</span>
                      <span className="tabular-nums font-medium text-[#146C3B]">
                        {item.praiseCount} praise{item.praiseCount === 1 ? '' : 's'} (
                        {item.praisePct}%)
                      </span>
                      <ArrowRight className="h-4 w-4 text-[#4B5553] transition group-hover:translate-x-0.5 group-hover:text-[#0D6E6E]" />
                    </div>
                  </div>

                  {/* Proportional stacked bar scaled against total analyzed reviews */}
                  <div className="h-2 w-full overflow-hidden rounded-full bg-[#ECEEEB]">
                    <div
                      className="flex h-full overflow-hidden rounded-full transition-all duration-300"
                      style={{ width: `${Math.max(4, item.barTotalPct)}%` }}
                    >
                      {item.complaintCount > 0 && (
                        <div
                          className="h-full bg-[#C93B2B]"
                          style={{ width: `${item.complaintSegPct}%` }}
                        />
                      )}
                      {item.neutralCount > 0 && (
                        <div
                          className="h-full bg-[#D97706]"
                          style={{ width: `${item.neutralSegPct}%` }}
                        />
                      )}
                      {item.praiseCount > 0 && (
                        <div
                          className="h-full bg-[#15803D]"
                          style={{ width: `${item.praiseSegPct}%` }}
                        />
                      )}
                    </div>
                  </div>

                  {(item.sampleReasons.length > 0 || item.samplePraises.length > 0) && (
                    <div className="space-y-0.5 text-[13.5px]">
                      {item.sampleReasons.length > 0 && (
                        <p className="line-clamp-1 text-[#B42318]">
                          Complaints: {item.sampleReasons.map((r) => `"${r}"`).join(' · ')}
                        </p>
                      )}
                      {item.samplePraises.length > 0 && (
                        <p className="line-clamp-1 text-[#146C3B]">
                          Praised: {item.samplePraises.map((p) => `"${p}"`).join(' · ')}
                        </p>
                      )}
                    </div>
                  )}
                </button>
              );
            })}
          </div>

          {filteredRows.length > DEFAULT_VISIBLE_TOPICS && (
            <div className="mt-4 flex justify-center">
              <button
                type="button"
                onClick={() => setShowAll((prev) => !prev)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#D4D8D4] bg-[#F8FAF9] px-4 py-2 text-[13px] font-semibold text-[#141817] transition hover:bg-[#ECEEEB]"
              >
                {showAll ? (
                  <>
                    Show top {DEFAULT_VISIBLE_TOPICS} topics
                    <NavArrowUp className="h-3.5 w-3.5" />
                  </>
                ) : (
                  <>
                    Show all {filteredRows.length} topics ({hiddenCount} more)
                    <NavArrowDown className="h-3.5 w-3.5" />
                  </>
                )}
              </button>
            </div>
          )}
        </>
      )}
    </section>
  );
}
