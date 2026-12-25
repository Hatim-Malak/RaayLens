import { Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';

const SENTIMENT_META = [
  { key: 'positive', label: 'Positive', color: '#10b981' },
  { key: 'negative', label: 'Negative', color: '#e11d48' },
  { key: 'mixed', label: 'Mixed', color: '#f59e0b' },
  { key: 'neutral', label: 'Neutral', color: '#64748b' },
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
    .slice(0, 4);

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="mb-4 flex items-center justify-between">
        <div>
          <h3 className="text-base font-semibold text-slate-900">Sentiment Distribution</h3>
          <p className="text-xs text-slate-500">Share of analyzed reviews by overall tone.</p>
        </div>
      </div>

      {total === 0 ? (
        <div className="flex h-64 items-center justify-center rounded-lg border border-dashed border-slate-200 bg-slate-50 text-sm text-slate-500">
          N/A (no analyzed reviews yet)
        </div>
      ) : (
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={pieData}
                dataKey="value"
                nameKey="name"
                innerRadius={52}
                outerRadius={84}
                paddingAngle={3}
              >
                {pieData.map((entry) => (
                  <Cell key={entry.name} fill={entry.color} />
                ))}
              </Pie>
              <Tooltip
                formatter={(value) => [`${value} (${Math.round((value / total) * 100)}%)`, 'Reviews']}
              />
              <Legend verticalAlign="bottom" height={32} />
            </PieChart>
          </ResponsiveContainer>
        </div>
      )}

      {topPraised.length > 0 && (
        <div className="mt-4 border-t border-slate-100 pt-3">
          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
            Most Praised Features
          </p>
          <div className="flex flex-wrap gap-2">
            {topPraised.map((item) => (
              <span
                key={item.feature}
                className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700"
              >
                {item.feature}: {item.praiseCount}
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
