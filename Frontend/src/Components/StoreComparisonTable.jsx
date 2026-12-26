import { Star } from 'lucide-react';
import StatusBadge from './StatusBadge';

function formatDate(value) {
  if (!value) return 'Not checked yet';
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? 'Not checked yet' : d.toLocaleDateString();
}

export default function StoreComparisonTable({ product, storeBreakdown = [] }) {
  const rows =
    storeBreakdown.length > 0
      ? storeBreakdown
      : (product?.listings || []).map((lst) => ({
          listingId: lst.listingId,
          store: lst.store,
          accessStatus: lst.accessStatus,
          savedCount: lst.coverage?.savedCount ?? lst.lastSampleSize ?? 0,
          analyzedCount: lst.coverage?.analyzedCount ?? 0,
          averageRating: null,
          negativeSharePct: null,
          topComplaint: null,
          lastCollectedAt: lst.lastCollectedAt,
        }));

  if (rows.length === 0) return null;

  return (
    <section className="rounded-xl border border-[#E4E7E4] bg-white p-6">
      <div className="border-b border-[#ECEEEB] pb-3">
        <h2 className="text-base font-semibold text-[#141817]">Store breakdown</h2>
        <p className="mt-0.5 text-xs text-[#5A6260]">
          Performance and top complaint by store for {product?.model} · {product?.variant}.
        </p>
      </div>

      <div className="mt-3 overflow-x-auto">
        <table className="min-w-full divide-y divide-[#ECEEEB] text-left text-sm">
          <thead>
            <tr className="text-xs font-medium text-[#5A6260]">
              <th className="py-2.5 pr-4">Store</th>
              <th className="px-4 py-2.5">Status</th>
              <th className="px-4 py-2.5">Analyzed / Saved</th>
              <th className="px-4 py-2.5">Avg Rating</th>
              <th className="px-4 py-2.5">Negative Share</th>
              <th className="px-4 py-2.5">Top Complaint</th>
              <th className="pl-4 py-2.5">Last Checked</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#ECEEEB]">
            {rows.map((row) => (
              <tr key={row.listingId}>
                <td className="py-3 pr-4 font-semibold uppercase text-[#141817]">{row.store}</td>
                <td className="px-4 py-3">
                  <StatusBadge status={row.accessStatus} />
                </td>
                <td className="tabular-nums px-4 py-3 text-[#2E3533]">
                  {row.analyzedCount} / {row.savedCount}
                </td>
                <td className="tabular-nums px-4 py-3 text-[#141817]">
                  {row.averageRating !== null && row.averageRating !== undefined ? (
                    <span className="inline-flex items-center gap-1 font-medium">
                      {row.averageRating}
                      <Star className="h-3.5 w-3.5 fill-[#D97706] text-[#D97706]" />
                    </span>
                  ) : (
                    'N/A'
                  )}
                </td>
                <td className="tabular-nums px-4 py-3 text-[#2E3533]">
                  {row.negativeSharePct !== null && row.negativeSharePct !== undefined
                    ? `${Math.round(row.negativeSharePct)}%`
                    : 'N/A'}
                </td>
                <td className="px-4 py-3 capitalize text-[#2E3533]">
                  {row.topComplaint || 'None'}
                </td>
                <td className="pl-4 py-3 text-[#5A6260]">{formatDate(row.lastCollectedAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
