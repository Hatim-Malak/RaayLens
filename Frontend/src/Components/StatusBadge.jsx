const STATUS_STYLES = {
  completed: 'bg-[#E6F4EC] text-[#146C3B]',
  accessible: 'bg-[#E6F4EC] text-[#146C3B]',
  positive: 'bg-[#E6F4EC] text-[#146C3B]',
  active: 'bg-[#E8F3F3] text-[#0D6E6E]',
  analyzing: 'bg-[#E8F3F3] text-[#0D6E6E]',
  collecting: 'bg-[#E8F3F3] text-[#0D6E6E]',
  aggregating: 'bg-[#E8F3F3] text-[#0D6E6E]',
  queued: 'bg-[#ECEEEB] text-[#4B5553]',
  pending: 'bg-[#ECEEEB] text-[#4B5553]',
  neutral: 'bg-[#ECEEEB] text-[#4B5553]',
  partial: 'bg-[#FEF3C7] text-[#92400E]',
  paused: 'bg-[#FEF3C7] text-[#92400E]',
  interrupted: 'bg-[#FEF3C7] text-[#92400E]',
  mixed: 'bg-[#FEF3C7] text-[#92400E]',
  flagged: 'bg-[#FEF3C7] text-[#92400E]',
  no_reviews: 'bg-[#ECEEEB] text-[#4B5553]',
  restricted: 'bg-[#FDECEC] text-[#B42318]',
  failed: 'bg-[#FDECEC] text-[#B42318]',
  error: 'bg-[#FDECEC] text-[#B42318]',
  negative: 'bg-[#FDECEC] text-[#B42318]',
};

const PLAIN_LABELS = {
  accessible: 'Ready',
  completed: 'Up to date',
  pending: 'Not checked yet',
  restricted: 'Blocked by store',
  no_reviews: 'No reviews yet',
  partial: 'Partial sample',
  paused: 'Paused (rate limit)',
  interrupted: 'Paused',
  failed: 'Failed',
  error: 'Needs attention',
  positive: 'Positive',
  negative: 'Negative',
  mixed: 'Mixed',
  neutral: 'Neutral',
  flagged: 'Needs review',
};

export default function StatusBadge({ status, label }) {
  const key = String(status || 'pending').toLowerCase();
  const style = STATUS_STYLES[key] || STATUS_STYLES.pending;
  const text = label || PLAIN_LABELS[key] || key.replace(/_/g, ' ');

  return (
    <span
      className={`inline-flex items-center rounded-md px-2.5 py-0.5 text-[13px] font-medium ${style}`}
    >
      {text}
    </span>
  );
}
