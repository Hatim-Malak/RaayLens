import StatusBadge from './StatusBadge';

function formatDate(value) {
  if (!value) return 'N/A';
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? 'N/A' : d.toLocaleDateString();
}

export default function StoreComparisonTable({ product }) {
  const listings = product?.listings || [];
  if (listings.length === 0) return null;

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-base font-semibold text-slate-900">
            Cross-Store Coverage Comparison
          </h3>
          <p className="text-xs text-slate-500">
            Variant: {product.model} — {product.variant}. Blocked stores never affect usable stores.
          </p>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
          <thead>
            <tr className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              <th className="py-2.5 pr-4">Store</th>
              <th className="px-4 py-2.5">Access Status</th>
              <th className="px-4 py-2.5">Saved Sample</th>
              <th className="px-4 py-2.5">Analyzed</th>
              <th className="pl-4 py-2.5">Last Collected</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {listings.map((lst) => (
              <tr key={lst.listingId}>
                <td className="py-3 pr-4 font-semibold uppercase text-slate-800">{lst.store}</td>
                <td className="px-4 py-3">
                  <StatusBadge status={lst.accessStatus} />
                </td>
                <td className="px-4 py-3 text-slate-700">
                  {lst.coverage?.savedCount ?? lst.lastSampleSize ?? 'N/A'}
                </td>
                <td className="px-4 py-3 text-slate-700">
                  {lst.coverage?.analyzedCount ?? 'N/A'}
                </td>
                <td className="pl-4 py-3 text-slate-500">{formatDate(lst.lastCollectedAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
