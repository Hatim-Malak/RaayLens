import { Refresh } from 'iconoir-react';

const FEATURE_OPTIONS = [
  'battery life',
  'call quality',
  'sound',
  'comfort',
  'connectivity',
  'build quality',
  'delivery',
  'returns',
  'pricing',
  'charging',
];

export default function FilterBar({
  filters,
  stores = [],
  showFeatureAndSentiment = false,
  onChangeFilter,
  onReset,
}) {
  const hasActiveFilters = Object.values(filters).some((v) => v !== '' && v !== null);
  const topicOptions =
    filters.feature && !FEATURE_OPTIONS.includes(filters.feature)
      ? [filters.feature, ...FEATURE_OPTIONS]
      : FEATURE_OPTIONS;

  return (
    <div className="flex flex-wrap items-center gap-2">
      <select
        aria-label="Filter by store"
        value={filters.store}
        onChange={(e) => onChangeFilter('store', e.target.value)}
        className="rounded-lg border border-[#D4D8D4] bg-[#F8FAF9] px-3 py-1.5 text-[13px] font-medium text-[#2E3533] focus:border-[#0D6E6E] focus:outline-none"
      >
        <option value="">All stores</option>
        {stores.map((s) => (
          <option key={s} value={s}>
            {s.toUpperCase()}
          </option>
        ))}
      </select>

      <select
        aria-label="Filter by star rating"
        value={filters.rating}
        onChange={(e) => onChangeFilter('rating', e.target.value)}
        className="rounded-lg border border-[#D4D8D4] bg-[#F8FAF9] px-3 py-1.5 text-[13px] font-medium text-[#2E3533] focus:border-[#0D6E6E] focus:outline-none"
      >
        <option value="">All ratings</option>
        {[5, 4, 3, 2, 1].map((r) => (
          <option key={r} value={String(r)}>
            {r} Star{r === 1 ? '' : 's'}
          </option>
        ))}
      </select>

      {showFeatureAndSentiment && (
        <>
          <select
            aria-label="Filter by topic"
            value={filters.feature}
            onChange={(e) => onChangeFilter('feature', e.target.value)}
            className="rounded-lg border border-[#D4D8D4] bg-[#F8FAF9] px-3 py-1.5 text-[13px] font-medium text-[#2E3533] focus:border-[#0D6E6E] focus:outline-none"
          >
            <option value="">All topics</option>
            {topicOptions.map((f) => (
              <option key={f} value={f}>
                {f}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by mood"
            value={filters.sentiment}
            onChange={(e) => onChangeFilter('sentiment', e.target.value)}
            className="rounded-lg border border-[#D4D8D4] bg-[#F8FAF9] px-3 py-1.5 text-[13px] font-medium text-[#2E3533] focus:border-[#0D6E6E] focus:outline-none"
          >
            <option value="">All moods</option>
            <option value="positive">Positive</option>
            <option value="negative">Negative</option>
            <option value="mixed">Mixed</option>
            <option value="neutral">Neutral</option>
          </select>
        </>
      )}

      <input
        type="date"
        aria-label="From date"
        value={filters.from}
        onChange={(e) => onChangeFilter('from', e.target.value)}
        className="rounded-lg border border-[#D4D8D4] bg-[#F8FAF9] px-2.5 py-1.5 text-[13px] text-[#2E3533] focus:border-[#0D6E6E] focus:outline-none"
      />
      <span className="text-[13px] text-[#5A6260]">to</span>
      <input
        type="date"
        aria-label="To date"
        value={filters.to}
        onChange={(e) => onChangeFilter('to', e.target.value)}
        className="rounded-lg border border-[#D4D8D4] bg-[#F8FAF9] px-2.5 py-1.5 text-[13px] text-[#2E3533] focus:border-[#0D6E6E] focus:outline-none"
      />

      {hasActiveFilters && (
        <button
          type="button"
          onClick={onReset}
          className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[13px] font-semibold text-[#0D6E6E] hover:bg-[#E8F3F3]"
        >
          <Refresh className="h-3.5 w-3.5" strokeWidth={1.8} />
          Reset
        </button>
      )}
    </div>
  );
}
