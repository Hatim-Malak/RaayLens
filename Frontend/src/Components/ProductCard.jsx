import { Link } from 'react-router-dom';
import { BarChart3, ExternalLink, MessageSquareText, RefreshCw, ShieldAlert } from 'lucide-react';
import StatusBadge from './StatusBadge';

function formatDateTime(value) {
  if (!value) return 'Never run';
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? 'Never run' : d.toLocaleString();
}

export default function ProductCard({ product, onRefreshListing, busyListingId, hasActiveJob }) {
  const totalSaved = product.listings.reduce(
    (sum, lst) => sum + (lst.coverage?.savedCount || 0),
    0
  );
  const totalAnalyzed = product.listings.reduce(
    (sum, lst) => sum + (lst.coverage?.analyzedCount || 0),
    0
  );

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-slate-300">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-4">
        <div>
          <h3 className="text-lg font-semibold text-slate-900">{product.name}</h3>
          <p className="mt-0.5 text-sm text-slate-500">
            Model: <span className="font-medium text-slate-700">{product.model}</span> · Variant:{' '}
            <span className="font-medium text-slate-700">{product.variant}</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700">
            {totalAnalyzed} / {totalSaved} analyzed
          </span>
          <Link
            to={`/products/${product.productId}`}
            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700 transition hover:bg-indigo-100"
          >
            <BarChart3 className="h-3.5 w-3.5" />
            Dashboard
          </Link>
          <Link
            to={`/products/${product.productId}/reviews`}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
          >
            <MessageSquareText className="h-3.5 w-3.5" />
            Reviews
          </Link>
        </div>
      </div>

      <div className="mt-4 space-y-3">
        {product.listings.map((listing) => {
          const isThisBusy = busyListingId === listing.listingId;
          const isRestricted = listing.accessStatus === 'restricted';

          return (
            <div
              key={listing.listingId}
              className="flex flex-col justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50/70 p-3.5 sm:flex-row sm:items-center"
            >
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-bold uppercase tracking-wide text-slate-800">
                    {listing.store}
                  </span>
                  <StatusBadge status={listing.accessStatus} />
                  <span className="text-xs text-slate-500">
                    Sample: {listing.coverage?.savedCount ?? listing.lastSampleSize ?? 0} reviews (
                    {listing.coverage?.analyzedCount ?? 0} analyzed)
                  </span>
                </div>

                <div className="mt-1 flex items-center gap-1.5 text-xs text-slate-500">
                  <a
                    href={listing.url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex max-w-md items-center gap-1 truncate text-indigo-600 hover:underline"
                  >
                    {listing.url}
                    <ExternalLink className="h-3 w-3 shrink-0" />
                  </a>
                </div>

                <p className="mt-1 text-[11px] text-slate-400">
                  Last run: {formatDateTime(listing.lastCollectedAt)}
                </p>

                {isRestricted && (
                  <p className="mt-1.5 inline-flex items-center gap-1 text-xs font-medium text-rose-700">
                    <ShieldAlert className="h-3.5 w-3.5" />
                    Access restricted by store (login/CAPTCHA/block). Scraping stopped; other stores remain usable.
                  </p>
                )}
              </div>

              <button
                type="button"
                disabled={hasActiveJob || isThisBusy}
                onClick={() => onRefreshListing(listing.listingId)}
                className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 shadow-sm transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${isThisBusy ? 'animate-spin' : ''}`} />
                {isThisBusy ? 'Starting...' : 'Scrape & Analyze'}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
