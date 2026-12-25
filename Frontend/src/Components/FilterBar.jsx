import { FilterX } from 'lucide-react';

const FEATURE_OPTIONS = [
  'battery life',
  'call quality',
  'sound',
  'comfort',
  'connectivity',
  'other',
];

export default function FilterBar({
  filters,
  stores = [],
  showFeatureAndSentiment = false,
  onChangeFilter,
  onReset,
}) {
  const hasActiveFilters = Object.values(filters).some((v) => v !== '' && v !== null);

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="flex flex-wrap items-end gap-3">
        <div className="min-w-[130px] flex-1">
          <label className="mb-1 block text-xs font-medium text-slate-600">Store</label>
          <select
            value={filters.store}
            onChange={(e) => onChangeFilter('store', e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm focus:border-indigo-500 focus:outline-none"
          >
            <option value="">All stores</option>
            {stores.map((s) => (
              <option key={s} value={s}>
                {s.toUpperCase()}
              </option>
            ))}
          </select>
        </div>

        <div className="min-w-[120px] flex-1">
          <label className="mb-1 block text-xs font-medium text-slate-600">Rating</label>
          <select
            value={filters.rating}
            onChange={(e) => onChangeFilter('rating', e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm focus:border-indigo-500 focus:outline-none"
          >
            <option value="">All ratings</option>
            {[5, 4, 3, 2, 1].map((r) => (
              <option key={r} value={String(r)}>
                {r} Star{r === 1 ? '' : 's'}
              </option>
            ))}
          </select>
        </div>

        {showFeatureAndSentiment && (
          <>
            <div className="min-w-[140px] flex-1">
              <label className="mb-1 block text-xs font-medium text-slate-600">Feature</label>
              <select
                value={filters.feature}
                onChange={(e) => onChangeFilter('feature', e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm focus:border-indigo-500 focus:outline-none"
              >
                <option value="">All features</option>
                {FEATURE_OPTIONS.map((f) => (
                  <option key={f} value={f}>
                    {f}
                  </option>
                ))}
              </select>
            </div>

            <div className="min-w-[130px] flex-1">
              <label className="mb-1 block text-xs font-medium text-slate-600">Sentiment</label>
              <select
                value={filters.sentiment}
                onChange={(e) => onChangeFilter('sentiment', e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm focus:border-indigo-500 focus:outline-none"
              >
                <option value="">All tones</option>
                <option value="positive">Positive</option>
                <option value="negative">Negative</option>
                <option value="mixed">Mixed</option>
                <option value="neutral">Neutral</option>
              </select>
            </div>
          </>
        )}

        <div className="min-w-[140px] flex-1">
          <label className="mb-1 block text-xs font-medium text-slate-600">From date</label>
          <input
            type="date"
            value={filters.from}
            onChange={(e) => onChangeFilter('from', e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm focus:border-indigo-500 focus:outline-none"
          />
        </div>

        <div className="min-w-[140px] flex-1">
          <label className="mb-1 block text-xs font-medium text-slate-600">To date</label>
          <input
            type="date"
            value={filters.to}
            onChange={(e) => onChangeFilter('to', e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm focus:border-indigo-500 focus:outline-none"
          />
        </div>

        {hasActiveFilters && (
          <button
            type="button"
            onClick={onReset}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
          >
            <FilterX className="h-3.5 w-3.5" />
            Clear
          </button>
        )}
      </div>
    </div>
  );
}
