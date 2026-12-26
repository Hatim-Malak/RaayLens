import { RotateCcw } from 'lucide-react';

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
    <div className="flex flex-wrap items-center gap-2.5">
      <select
        aria-label="Filter by store"
        value={filters.store}
        onChange={(e) => onChangeFilter('store', e.target.value)}
        className="rounded-lg border border-[#D4D8D4] bg-white px-3 py-1.5 text-xs font-medium text-[#2E3533] focus:border-[#0D6E6E] focus:outline-none"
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
        className="rounded-lg border border-[#D4D8D4] bg-white px-3 py-1.5 text-xs font-medium text-[#2E3533] focus:border-[#0D6E6E] focus:outline-none"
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
            className="rounded-lg border border-[#D4D8D4] bg-white px-3 py-1.5 text-xs font-medium text-[#2E3533] focus:border-[#0D6E6E] focus:outline-none"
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
            className="rounded-lg border border-[#D4D8D4] bg-white px-3 py-1.5 text-xs font-medium text-[#2E3533] focus:border-[#0D6E6E] focus:outline-none"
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
        className="rounded-lg border border-[#D4D8D4] bg-white px-2.5 py-1.5 text-xs text-[#2E3533] focus:border-[#0D6E6E] focus:outline-none"
      />
      <span className="text-xs text-[#68726F]">to</span>
      <input
        type="date"
        aria-label="To date"
        value={filters.to}
        onChange={(e) => onChangeFilter('to', e.target.value)}
        className="rounded-lg border border-[#D4D8D4] bg-white px-2.5 py-1.5 text-xs text-[#2E3533] focus:border-[#0D6E6E] focus:outline-none"
      />

      {hasActiveFilters && (
        <button
          type="button"
          onClick={onReset}
          className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-[#0D6E6E] hover:bg-[#E8F3F3]"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Reset
        </button>
      )}
    </div>
  );
}
