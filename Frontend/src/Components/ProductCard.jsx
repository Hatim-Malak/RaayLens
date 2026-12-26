import { Link } from 'react-router-dom';
import { ArrowRight, OpenNewWindow, RefreshDouble } from 'iconoir-react';
import StatusBadge from './StatusBadge';

function formatDateTime(value) {
  if (!value) return 'Never checked';
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? 'Never checked' : d.toLocaleString();
}

export default function ProductCard({ product, onRefreshListing, busyListingId, hasActiveJob }) {
  return (
    <section className="rounded-xl border border-[#E4E7E4] bg-white p-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#ECEEEB] pb-4">
        <div>
          <h2 className="text-lg font-semibold text-[#141817]">{product.name}</h2>
          <p className="text-xs text-[#5A6260]">
            Model {product.model} · Variant {product.variant}
          </p>
        </div>

        <Link
          to={`/products/${product.productId}`}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#E8F3F3] px-3.5 py-2 text-xs font-semibold text-[#0A4D4D] transition hover:bg-[#D7EBEB]"
        >
          Open Insights
          <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.8} />
        </Link>
      </div>

      <div className="divide-y divide-[#ECEEEB]">
        {product.listings.map((listing) => {
          const isBusy = busyListingId === listing.listingId;
          return (
            <div
              key={listing.listingId}
              className="flex flex-col justify-between gap-3 py-3.5 last:pb-0 sm:flex-row sm:items-center"
            >
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="text-xs font-bold uppercase tracking-wide text-[#141817]">
                    {listing.store}
                  </span>
                  <StatusBadge status={listing.accessStatus} />
                  <span className="tabular-nums text-xs text-[#4B5553]">
                    {listing.coverage?.savedCount ?? 0} reviews (
                    {listing.coverage?.analyzedCount ?? 0} analyzed)
                  </span>
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-[#5A6260]">
                  <a
                    href={listing.url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex max-w-md items-center gap-1 truncate text-[#0D6E6E] hover:underline"
                  >
                    {listing.url}
                    <OpenNewWindow className="h-3 w-3 shrink-0" strokeWidth={1.8} />
                  </a>
                  <span>· {formatDateTime(listing.lastCollectedAt)}</span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {listing.hasMoreReviews || (listing.coverage?.pendingCount || 0) > 0 ? (
                  <button
                    type="button"
                    disabled={hasActiveJob || isBusy}
                    onClick={() => onRefreshListing(listing.listingId, 'next')}
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-[#0D6E6E] px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-[#095555] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <RefreshDouble className={`h-3.5 w-3.5 ${isBusy ? 'animate-spin' : ''}`} strokeWidth={1.8} />
                    {isBusy ? 'Starting...' : 'Process next 50'}
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={hasActiveJob || isBusy}
                    onClick={() => onRefreshListing(listing.listingId, 'next')}
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-[#D4D8D4] bg-white px-3 py-1.5 text-xs font-semibold text-[#141817] transition hover:bg-[#F6F7F5] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <RefreshDouble className={`h-3.5 w-3.5 ${isBusy ? 'animate-spin' : ''}`} strokeWidth={1.8} />
                    {isBusy ? 'Starting...' : 'Scrape & Analyze (50)'}
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
