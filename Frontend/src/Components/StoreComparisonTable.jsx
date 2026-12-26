import { StarSolid } from 'iconoir-react';
import StatusBadge from './StatusBadge';

function formatDate(value) {
  if (!value) return 'Not checked';
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? 'Not checked' : d.toLocaleDateString();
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
    <section className="flex h-full flex-col rounded-xl border border-[#E4E7E4] bg-white p-6">
      <div className="border-b border-[#ECEEEB] pb-3.5">
        <h2 className="text-[17px] font-semibold text-[#141817]">Store breakdown</h2>
        <p className="mt-0.5 text-[13px] text-[#4B5553]">
          Performance and top complaint by store for {product?.model} · {product?.variant}.
        </p>
      </div>

      <div className="mt-3 overflow-x-auto">
        <table className="min-w-full divide-y divide-[#ECEEEB] text-left text-sm">
          <thead>
            <tr className="text-[13px] font-medium text-[#4B5553]">
              <th className="py-2.5 pr-3">Store</th>
              <th className="px-2.5 py-2.5">Status</th>
              <th className="px-2.5 py-2.5">Read</th>
              <th className="px-2.5 py-2.5">Rating</th>
              <th className="px-2.5 py-2.5">Neg.</th>
              <th className="px-2.5 py-2.5">Top Issue</th>
              <th className="pl-2.5 py-2.5 text-right">Checked</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#ECEEEB]">
            {rows.map((row) => (
              <tr key={row.listingId}>
                <td className="py-3 pr-3 font-semibold uppercase text-[#141817]">{row.store}</td>
                <td className="px-2.5 py-3">
                  <StatusBadge status={row.accessStatus} />
                </td>
                <td className="tabular-nums whitespace-nowrap px-2.5 py-3 text-[#2E3533]">
                  {row.analyzedCount}/{row.savedCount}
                </td>
                <td className="tabular-nums whitespace-nowrap px-2.5 py-3 text-[#141817]">
                  {row.averageRating !== null && row.averageRating !== undefined ? (
                    <span className="inline-flex items-center gap-1 font-medium">
                      {row.averageRating}
                      <StarSolid className="h-3 w-3 text-[#D97706]" />
                    </span>
                  ) : (
                    'N/A'
                  )}
                </td>
                <td className="tabular-nums whitespace-nowrap px-2.5 py-3 text-[#2E3533]">
                  {row.negativeSharePct !== null && row.negativeSharePct !== undefined
                    ? `${Math.round(row.negativeSharePct)}%`
                    : 'N/A'}
                </td>
                <td className="px-2.5 py-3 capitalize text-[#2E3533]">
                  {row.topComplaint || 'None'}
                </td>
                <td className="whitespace-nowrap pl-2.5 py-3 text-right text-[#5A6260]">
                  {formatDate(row.lastCollectedAt)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
