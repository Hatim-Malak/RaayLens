import { ArrowRight } from 'lucide-react';
import {
  Bar,
  BarChart,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

export default function ComplaintBarChart({ features = [], totalAnalyzed = 0, onSelectFeature }) {
  const rows = features.map((f) => {
    const sharePct =
      totalAnalyzed > 0 ? Math.round((f.complaintCount / totalAnalyzed) * 100) : 0;
    return {
      feature: f.feature,
      complaintCount: f.complaintCount,
      praiseCount: f.praiseCount,
      sharePct,
    };
  });

  const complaintRows = rows.filter((r) => r.complaintCount > 0);
  const displayRows = complaintRows.length > 0 ? complaintRows : rows;

  return (
    <section className="rounded-xl border border-[#E4E7E4] bg-white p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2 pb-4 border-b border-[#ECEEEB]">
        <div>
          <h2 className="text-base font-semibold text-[#141817]">
            What customers complain about most
          </h2>
          <p className="mt-0.5 text-xs text-[#5A6260]">
            Click any topic to read the exact reviews behind that number.
          </p>
        </div>
        <span className="tabular-nums text-xs font-medium text-[#5A6260]">
          Out of {totalAnalyzed} analyzed review{totalAnalyzed === 1 ? '' : 's'}
        </span>
      </div>

      {totalAnalyzed === 0 || displayRows.length === 0 ? (
        <div className="py-12 text-center text-sm text-[#5A6260]">
          No analyzed complaints yet. Click <strong>Scrape &amp; Analyze</strong> above to scan reviews.
        </div>
      ) : (
        <div className="mt-5 space-y-5">
          {/* Interactive Recharts visual */}
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={displayRows}
                layout="vertical"
                margin={{ top: 0, right: 20, left: 4, bottom: 0 }}
              >
                <XAxis type="number" allowDecimals={false} hide />
                <YAxis
                  type="category"
                  dataKey="feature"
                  width={108}
                  axisLine={false}
                  tickLine={false}
                  tick={{ fontSize: 13, fill: '#141817', fontWeight: 500 }}
                />
                <Tooltip
                  cursor={{ fill: '#F6F7F5' }}
                  formatter={(value, _name, props) => [
                    `${value} of ${totalAnalyzed} reviews (${props.payload.sharePct}%)`,
                    'Complaints',
                  ]}
                  contentStyle={{
                    borderRadius: '8px',
                    borderColor: '#E4E7E4',
                    fontSize: '12px',
                    color: '#141817',
                  }}
                />
                <Bar
                  dataKey="complaintCount"
                  barSize={22}
                  radius={[0, 6, 6, 0]}
                  className="cursor-pointer"
                  onClick={(entry) => {
                    if (entry?.feature) onSelectFeature?.(entry.feature);
                  }}
                >
                  {displayRows.map((entry) => (
                    <Cell
                      key={entry.feature}
                      fill={entry.complaintCount > 0 ? '#C93B2B' : '#D4D8D4'}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>

          {/* Clean clickable plain-English rows */}
          <div className="divide-y divide-[#ECEEEB] border-t border-[#ECEEEB]">
            {displayRows.map((item) => (
              <button
                key={item.feature}
                type="button"
                onClick={() => onSelectFeature?.(item.feature)}
                className="group flex w-full items-center justify-between py-3 text-left transition hover:bg-[#F9FAF9] px-2 -mx-2 rounded-lg"
              >
                <span className="text-sm font-medium capitalize text-[#141817]">
                  {item.feature}
                </span>
                <span className="flex items-center gap-3">
                  <span className="tabular-nums text-sm text-[#4B5553]">
                    <strong className="font-semibold text-[#141817]">{item.complaintCount}</strong>{' '}
                    of {totalAnalyzed} ({item.sharePct}%)
                  </span>
                  <ArrowRight className="h-4 w-4 text-[#8A9390] transition group-hover:translate-x-0.5 group-hover:text-[#0D6E6E]" />
                </span>
              </button>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
