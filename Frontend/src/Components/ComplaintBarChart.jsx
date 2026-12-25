import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

export default function ComplaintBarChart({ features = [], totalAnalyzed = 0, onSelectFeature }) {
  const chartData = features.map((f) => ({
    feature: f.feature,
    complaintCount: f.complaintCount,
    praiseCount: f.praiseCount,
    sharePct:
      totalAnalyzed > 0 ? Number(((f.complaintCount / totalAnalyzed) * 100).toFixed(1)) : 0,
  }));

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-base font-semibold text-slate-900">Top Complaints by Feature</h3>
          <p className="text-xs text-slate-500">
            Click any bar to view the exact customer reviews behind that count.
          </p>
        </div>
        <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600">
          Base: {totalAnalyzed} analyzed
        </span>
      </div>

      {chartData.length === 0 || totalAnalyzed === 0 ? (
        <div className="flex h-64 items-center justify-center rounded-lg border border-dashed border-slate-200 bg-slate-50 text-sm text-slate-500">
          No analyzed complaint data available for the current filters.
        </div>
      ) : (
        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={chartData}
              layout="vertical"
              margin={{ top: 4, right: 24, left: 16, bottom: 4 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
              <XAxis type="number" allowDecimals={false} tick={{ fontSize: 12, fill: '#64748b' }} />
              <YAxis
                type="category"
                dataKey="feature"
                width={110}
                tick={{ fontSize: 12, fill: '#334155' }}
              />
              <Tooltip
                formatter={(value, _name, props) => [
                  `${value} of ${totalAnalyzed} (${props.payload.sharePct}%)`,
                  'Complaints',
                ]}
                contentStyle={{
                  borderRadius: '0.5rem',
                  borderColor: '#e2e8f0',
                  fontSize: '12px',
                }}
              />
              <Bar
                dataKey="complaintCount"
                radius={[0, 6, 6, 0]}
                className="cursor-pointer"
                onClick={(entry) => {
                  if (entry?.feature && typeof onSelectFeature === 'function') {
                    onSelectFeature(entry.feature);
                  }
                }}
              >
                {chartData.map((entry) => (
                  <Cell
                    key={entry.feature}
                    fill={entry.complaintCount > 0 ? '#e11d48' : '#cbd5e1'}
                  />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}

      {chartData.length > 0 && (
        <div className="mt-4 flex flex-wrap gap-2">
          {chartData.map((item) => (
            <button
              key={item.feature}
              type="button"
              onClick={() => onSelectFeature?.(item.feature)}
              className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 transition hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700"
            >
              {item.feature}: {item.complaintCount} ({item.sharePct}%)
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
