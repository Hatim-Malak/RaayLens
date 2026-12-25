import { AlertCircle, CheckCircle2, FileText, Star } from 'lucide-react';

export default function MetricSummaryCards({ analytics }) {
  const coverage = analytics?.coverage || {};
  const sampleRating = analytics?.sampleRating || {};

  const totalSaved = coverage.totalSaved ?? 0;
  const totalAnalyzed = coverage.totalAnalyzed ?? 0;
  const pendingCount = coverage.pendingCount ?? 0;
  const flaggedCount = coverage.flaggedCount ?? 0;
  const avgRating = sampleRating.average;
  const ratingCount = sampleRating.ratingCount ?? 0;

  const cards = [
    {
      label: 'Saved Reviews',
      value: totalSaved,
      hint: pendingCount > 0 ? `${pendingCount} pending analysis` : 'All saved reviews processed',
      icon: FileText,
      color: 'text-slate-700 bg-slate-100',
    },
    {
      label: 'Analyzed Coverage',
      value: totalSaved > 0 ? `${totalAnalyzed} / ${totalSaved}` : '0',
      hint:
        totalSaved > 0
          ? `${Math.round((totalAnalyzed / totalSaved) * 100)}% AI labeled`
          : 'Run collection first',
      icon: CheckCircle2,
      color: 'text-emerald-700 bg-emerald-100',
    },
    {
      label: 'Sample Rating',
      value: avgRating !== null && avgRating !== undefined ? `${avgRating} / 5` : 'N/A',
      hint: `From ${ratingCount} valid rating${ratingCount === 1 ? '' : 's'}`,
      icon: Star,
      color: 'text-amber-700 bg-amber-100',
    },
    {
      label: 'Flagged for Review',
      value: flaggedCount,
      hint: 'Excluded from sentiment shares',
      icon: AlertCircle,
      color: flaggedCount > 0 ? 'text-rose-700 bg-rose-100' : 'text-slate-600 bg-slate-100',
    },
  ];

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {cards.map((card) => {
        const Icon = card.icon;
        return (
          <div
            key={card.label}
            className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-500">{card.label}</span>
              <span className={`rounded-lg p-1.5 ${card.color}`}>
                <Icon className="h-4 w-4" />
              </span>
            </div>
            <p className="mt-2 text-2xl font-bold text-slate-900">{card.value}</p>
            <p className="mt-1 text-xs text-slate-500">{card.hint}</p>
          </div>
        );
      })}
    </div>
  );
}
