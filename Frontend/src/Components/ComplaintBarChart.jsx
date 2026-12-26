import { ArrowRight } from 'lucide-react';
import {
  Bar,
  BarChart,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

function formatFeatureLabel(feature) {
  if (!feature) return 'General issue';
  if (feature.toLowerCase() === 'other') return 'Other issues';
  return feature;
}

export default function ComplaintBarChart({
  features = [],
  totalAnalyzed = 0,
  isAnalyzing = false,
  onSelectFeature,
}) {
  const rows = features.map((f) => {
    const sharePct =
      totalAnalyzed > 0 ? Math.round((f.complaintCount / totalAnalyzed) * 100) : 0;
    const praisePct =
      totalAnalyzed > 0 ? Math.round((f.praiseCount / totalAnalyzed) * 100) : 0;
    return {
      feature: f.feature,
      displayName: formatFeatureLabel(f.feature),
      complaintCount: f.complaintCount,
      praiseCount: f.praiseCount,
      neutralCount: f.neutralCount || 0,
      netScore: f.netScore ?? f.praiseCount - f.complaintCount,
      sampleReasons: f.sampleReasons || [],
      samplePraises: f.samplePraises || [],
      sharePct,
      praisePct,
    };
  });

  const chartHeight = Math.max(96, Math.min(340, rows.length * 46));

  return (
    <section className="rounded-xl border border-[#E4E7E4] bg-white p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#ECEEEB] pb-4">
        <div>
          <h2 className="text-base font-semibold text-[#141817]">
            Topic breakdown: complaints vs. praise
          </h2>
          <p className="mt-0.5 text-xs text-[#5A6260]">
            See what needs fixing vs. what buyers praise. Click any topic to read those reviews.
          </p>
        </div>
        <span className="tabular-nums text-xs font-medium text-[#5A6260]">
          Out of {totalAnalyzed} analyzed review{totalAnalyzed === 1 ? '' : 's'}
        </span>
      </div>

      {totalAnalyzed === 0 || rows.length === 0 ? (
        <div className="py-12 text-center text-sm text-[#5A6260]">
          {isAnalyzing ? (
            'Collecting and reading reviews now — topic breakdown will appear here automatically.'
          ) : (
            <>
              No analyzed topics yet. Click <strong>Scrape &amp; Analyze</strong> above to scan
              reviews.
            </>
          )}
        </div>
      ) : (
        <div className="mt-5 space-y-5">
          {/* Stacked Recharts bar chart (Complaints vs Mixed/Neutral vs Praises) */}
          <div style={{ height: `${chartHeight}px` }} className="w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={rows}
                layout="vertical"
                margin={{ top: 0, right: 16, left: 4, bottom: 0 }}
              >
                <XAxis type="number" allowDecimals={false} hide />
                <YAxis
                  type="category"
                  dataKey="displayName"
                  width={126}
                  axisLine={false}
                  tickLine={false}
                  tick={{ fontSize: 13, fill: '#141817', fontWeight: 500 }}
                />
                <Tooltip
                  cursor={{ fill: '#F6F7F5' }}
                  contentStyle={{
                    borderRadius: '8px',
                    borderColor: '#E4E7E4',
                    fontSize: '12px',
                    color: '#141817',
                  }}
                />
                <Legend
                  verticalAlign="bottom"
                  height={28}
                  iconType="circle"
                  iconSize={8}
                  wrapperStyle={{ fontSize: '12px' }}
                />
                <Bar
                  dataKey="complaintCount"
                  stackId="topic"
                  name="Complaints"
                  fill="#C93B2B"
                  barSize={20}
                  className="cursor-pointer"
                  onClick={(entry) => entry?.feature && onSelectFeature?.(entry.feature)}
                />
                <Bar
                  dataKey="neutralCount"
                  stackId="topic"
                  name="Mixed / Neutral"
                  fill="#D97706"
                  barSize={20}
                  className="cursor-pointer"
                  onClick={(entry) => entry?.feature && onSelectFeature?.(entry.feature)}
                />
                <Bar
                  dataKey="praiseCount"
                  stackId="topic"
                  name="Praises"
                  fill="#15803D"
                  barSize={20}
                  radius={[0, 4, 4, 0]}
                  className="cursor-pointer"
                  onClick={(entry) => entry?.feature && onSelectFeature?.(entry.feature)}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>

          {/* Detailed clickable topic rows with net sentiment & real quotes */}
          <div className="divide-y divide-[#ECEEEB] border-t border-[#ECEEEB]">
            {rows.map((item) => {
              const netLabel = item.netScore > 0 ? `+${item.netScore}` : String(item.netScore);
              const netColor =
                item.netScore > 0
                  ? 'text-[#146C3B] bg-[#E6F4EC]'
                  : item.netScore < 0
                    ? 'text-[#B42318] bg-[#FDECEC]'
                    : 'text-[#4B5553] bg-[#ECEEEB]';

              return (
                <button
                  key={item.feature}
                  type="button"
                  onClick={() => onSelectFeature?.(item.feature)}
                  className="group -mx-2 flex w-full items-start justify-between gap-4 rounded-lg px-2 py-3.5 text-left transition hover:bg-[#F9FAF9]"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold capitalize text-[#141817]">
                        {item.displayName}
                      </span>
                      <span className={`tabular-nums rounded px-1.5 py-0.5 text-[11px] font-semibold ${netColor}`}>
                        Net {netLabel}
                      </span>
                    </div>

                    {item.sampleReasons.length > 0 && (
                      <p className="mt-1 line-clamp-2 text-xs text-[#B42318]">
                        Complaints: {item.sampleReasons.map((r) => `"${r}"`).join(' · ')}
                      </p>
                    )}
                    {item.samplePraises.length > 0 && (
                      <p className="mt-1 line-clamp-2 text-xs text-[#146C3B]">
                        Praised: {item.samplePraises.map((p) => `"${p}"`).join(' · ')}
                      </p>
                    )}
                  </div>

                  <div className="flex shrink-0 items-center gap-3 pt-0.5 text-right">
                    <div className="tabular-nums text-xs">
                      <div className="font-semibold text-[#B42318]">
                        {item.complaintCount} complaint{item.complaintCount === 1 ? '' : 's'} ({item.sharePct}%)
                      </div>
                      <div className="text-[#146C3B]">
                        {item.praiseCount} praise{item.praiseCount === 1 ? '' : 's'} ({item.praisePct}%)
                      </div>
                    </div>
                    <ArrowRight className="h-4 w-4 text-[#8A9390] transition group-hover:translate-x-0.5 group-hover:text-[#0D6E6E]" />
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
