import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

export default function ReviewTimelineChart({ timeline = [] }) {
  return (
    <section className="flex h-full flex-col rounded-xl border border-[#E4E7E4] bg-white p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[#ECEEEB] pb-4">
        <div>
          <h2 className="text-[17px] font-semibold text-[#141817]">
            Rating &amp; activity over time
          </h2>
          <p className="mt-0.5 text-[13px] text-[#4B5553]">
            Daily review mood volume alongside average star score.
          </p>
        </div>
        <span className="tabular-nums text-[13px] font-medium text-[#4B5553]">
          {timeline.length} date{timeline.length === 1 ? '' : 's'}
        </span>
      </div>

      {timeline.length === 0 ? (
        <div className="flex flex-1 items-center justify-center py-10 text-center text-sm text-[#5A6260]">
          No dated reviews available for the current filters.
        </div>
      ) : timeline.length === 1 ? (
        <div className="mt-4 flex flex-1 flex-col justify-center">
          <div className="grid grid-cols-2 gap-4 rounded-lg bg-[#F6F7F5] px-4 py-4 text-sm">
            <div>
              <span className="text-xs font-medium text-[#5A6260]">Recorded date</span>
              <p className="tabular-nums font-semibold text-[#141817]">{timeline[0].date}</p>
            </div>
            <div>
              <span className="text-xs font-medium text-[#5A6260]">Reviews</span>
              <p className="tabular-nums font-semibold text-[#141817]">{timeline[0].count}</p>
            </div>
            <div>
              <span className="text-xs font-medium text-[#5A6260]">Avg rating</span>
              <p className="tabular-nums font-semibold text-[#141817]">
                {timeline[0].averageRating !== null ? `${timeline[0].averageRating} ★` : 'N/A'}
              </p>
            </div>
            <div>
              <span className="text-xs font-medium text-[#5A6260]">Mood split</span>
              <p className="tabular-nums text-xs font-medium text-[#2E3533]">
                {timeline[0].positive} positive · {timeline[0].negative} negative
              </p>
            </div>
          </div>
        </div>
      ) : (
        <div className="mt-4 flex flex-1 flex-col justify-between gap-3">
          <div className="h-52 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={timeline} margin={{ top: 8, right: 16, left: -12, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#ECEEEB" vertical={false} />
              <XAxis
                dataKey="date"
                tick={{ fontSize: 11, fill: '#5A6260' }}
                tickLine={false}
                axisLine={{ stroke: '#E4E7E4' }}
              />
              <YAxis
                yAxisId="left"
                allowDecimals={false}
                tick={{ fontSize: 11, fill: '#5A6260' }}
                tickLine={false}
                axisLine={false}
              />
              <YAxis
                yAxisId="right"
                orientation="right"
                domain={[0, 5]}
                ticks={[1, 2, 3, 4, 5]}
                tick={{ fontSize: 11, fill: '#5A6260' }}
                tickLine={false}
                axisLine={false}
              />
              <Tooltip
                contentStyle={{
                  borderRadius: '8px',
                  borderColor: '#E4E7E4',
                  fontSize: '12px',
                  color: '#141817',
                }}
              />
              <Bar yAxisId="left" dataKey="positive" stackId="mood" name="Positive" fill="#15803D" radius={[0, 0, 0, 0]} />
              <Bar yAxisId="left" dataKey="mixed" stackId="mood" name="Mixed" fill="#D97706" />
              <Bar yAxisId="left" dataKey="negative" stackId="mood" name="Negative" fill="#C93B2B" radius={[4, 4, 0, 0]} />
              <Line
                yAxisId="right"
                type="monotone"
                dataKey="averageRating"
                name="Avg rating"
                stroke="#0D6E6E"
                strokeWidth={2.5}
                dot={{ r: 3, fill: '#0D6E6E' }}
                connectNulls
              />
            </ComposedChart>
          </ResponsiveContainer>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#ECEEEB] pt-3 text-[13px] text-[#4B5553]">
            <div className="flex flex-wrap items-center gap-3">
              <span className="inline-flex items-center gap-1">
                <span className="h-2 w-2 rounded-full bg-[#15803D]" />
                Positive
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-2 w-2 rounded-full bg-[#D97706]" />
                Mixed
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-2 w-2 rounded-full bg-[#C93B2B]" />
                Negative
              </span>
            </div>
            <span className="inline-flex items-center gap-1.5 font-medium text-[#0D6E6E]">
              <span className="h-0.5 w-3 bg-[#0D6E6E]" />
              Avg star rating
            </span>
          </div>
        </div>
      )}
    </section>
  );
}
