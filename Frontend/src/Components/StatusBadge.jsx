const STATUS_STYLES = {
  completed: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  accessible: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  positive: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  active: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  analyzing: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  collecting: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  aggregating: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  queued: 'bg-slate-100 text-slate-700 border-slate-200',
  pending: 'bg-slate-100 text-slate-700 border-slate-200',
  neutral: 'bg-slate-100 text-slate-700 border-slate-200',
  partial: 'bg-amber-50 text-amber-700 border-amber-200',
  paused: 'bg-amber-50 text-amber-700 border-amber-200',
  interrupted: 'bg-amber-50 text-amber-700 border-amber-200',
  mixed: 'bg-amber-50 text-amber-700 border-amber-200',
  flagged: 'bg-amber-50 text-amber-700 border-amber-200',
  no_reviews: 'bg-slate-100 text-slate-600 border-slate-200',
  restricted: 'bg-rose-50 text-rose-700 border-rose-200',
  failed: 'bg-rose-50 text-rose-700 border-rose-200',
  error: 'bg-rose-50 text-rose-700 border-rose-200',
  negative: 'bg-rose-50 text-rose-700 border-rose-200',
};

const LABELS = {
  no_reviews: 'No reviews yet',
  restricted: 'Access restricted',
};

export default function StatusBadge({ status, label }) {
  const key = String(status || 'pending').toLowerCase();
  const style = STATUS_STYLES[key] || STATUS_STYLES.pending;
  const text = label || LABELS[key] || key.replace(/_/g, ' ');

  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium capitalize ${style}`}
    >
      {text}
    </span>
  );
}
