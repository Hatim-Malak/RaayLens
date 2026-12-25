import StatusBadge from './StatusBadge';

function formatDate(value) {
  if (!value) return 'Not checked yet';
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? 'Not checked yet' : d.toLocaleDateString();
}

export default function StoreComparisonTable({ product }) {
  const listings = product?.listings || [];
  if (listings.length <= 1) return null;

  return (
    <section className="rounded-xl border border-[#E4E7E4] bg-white p-6">
      <div className="border-b border-[#ECEEEB] pb-3">
        <h2 className="text-base font-semibold text-[#141817]">Store comparison</h2>
        <p className="mt-0.5 text-xs text-[#5A6260]">
          Comparing the same variant ({product.model} · {product.variant}) across stores.
        </p>
      </div>

      <div className="mt-3 overflow-x-auto">
        <table className="min-w-full divide-y divide-[#ECEEEB] text-left text-sm">
          <thead>
            <tr className="text-xs font-medium text-[#5A6260]">
              <th className="py-2.5 pr-4">Store</th>
              <th className="px-4 py-2.5">Status</th>
              <th className="px-4 py-2.5">Saved reviews</th>
              <th className="px-4 py-2.5">Analyzed</th>
              <th className="pl-4 py-2.5">Last checked</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#ECEEEB]">
            {listings.map((lst) => (
              <tr key={lst.listingId}>
                <td className="py-3 pr-4 font-semibold uppercase text-[#141817]">{lst.store}</td>
                <td className="px-4 py-3">
                  <StatusBadge status={lst.accessStatus} />
                </td>
                <td className="tabular-nums px-4 py-3 text-[#2E3533]">
                  {lst.coverage?.savedCount ?? lst.lastSampleSize ?? 'N/A'}
                </td>
                <td className="tabular-nums px-4 py-3 text-[#2E3533]">
                  {lst.coverage?.analyzedCount ?? 'N/A'}
                </td>
                <td className="pl-4 py-3 text-[#5A6260]">{formatDate(lst.lastCollectedAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
