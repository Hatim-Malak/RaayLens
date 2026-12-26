import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';

const SENTIMENT_META = [
  { key: 'positive', label: 'Positive', color: '#15803D' },
  { key: 'mixed', label: 'Mixed', color: '#D97706' },
  { key: 'negative', label: 'Negative', color: '#C93B2B' },
  { key: 'neutral', label: 'Neutral', color: '#8A9390' },
];

export default function SentimentPieChart({ sentimentDistribution = {}, features = [] }) {
  const total = SENTIMENT_META.reduce(
    (sum, item) => sum + (sentimentDistribution[item.key] || 0),
    0
  );

  const pieData = SENTIMENT_META.map((item) => ({
    name: item.label,
    value: sentimentDistribution[item.key] || 0,
    color: item.color,
  })).filter((item) => item.value > 0);

  const topPraised = [...features]
    .filter((f) => f.praiseCount > 0)
    .sort((a, b) => b.praiseCount - a.praiseCount)
    .slice(0, 5);

  return (
    <section className="flex h-full flex-col rounded-xl border border-[#E4E7E4] bg-white p-5 sm:p-6">
      <div className="border-b border-[#ECEEEB] pb-4">
        <h2 className="text-[17px] font-semibold text-[#141817]">Overall customer mood</h2>
        <p className="mt-0.5 text-[13px] text-[#4B5553]">
          How reviewers felt overall, plus the features they praised.
        </p>
      </div>

      {total === 0 ? (
        <div className="flex flex-1 items-center justify-center py-12 text-center text-sm text-[#5A6260]">
          No sentiment data yet.
        </div>
      ) : (
        <div className="mt-4 flex flex-1 flex-col justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="h-36 w-36 shrink-0">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={pieData}
                    dataKey="value"
                    nameKey="name"
                    innerRadius={38}
                    outerRadius={62}
                    paddingAngle={2}
                    stroke="none"
                  >
                    {pieData.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(value) => [
                      `${value} (${Math.round((value / total) * 100)}%)`,
                      'Reviews',
                    ]}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>

            <div className="flex-1 space-y-2">
              {SENTIMENT_META.map((item) => {
                const count = sentimentDistribution[item.key] || 0;
                const pct = total > 0 ? Math.round((count / total) * 100) : 0;
                return (
                  <div key={item.key} className="flex items-center justify-between text-sm">
                    <span className="flex items-center gap-2 text-[#2E3533]">
                      <span
                        className="h-2.5 w-2.5 rounded-full"
                        style={{ backgroundColor: item.color }}
                      />
                      {item.label}
                    </span>
                    <span className="tabular-nums font-medium text-[#141817]">
                      {count} <span className="text-[13px] font-normal text-[#4B5553]">({pct}%)</span>
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {topPraised.length > 0 && (
            <div className="border-t border-[#ECEEEB] pt-3">
              <h3 className="text-[13px] font-semibold text-[#4B5553]">Most praised highlights</h3>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {topPraised.map((item) => (
                  <span
                    key={item.feature}
                    className="tabular-nums rounded-md bg-[#E6F4EC] px-2.5 py-1 text-[13px] font-medium capitalize text-[#146C3B]"
                  >
                    {item.feature} · {item.praiseCount}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
