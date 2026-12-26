import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ExternalLink, Plus, RefreshCw, Star } from 'lucide-react';
import toast from 'react-hot-toast';
import AddProductDrawer from '../Components/AddProductDrawer';
import ComplaintBarChart from '../Components/ComplaintBarChart';
import ExecutiveSummaryCard from '../Components/ExecutiveSummaryCard';
import FeatureRequestsPanel from '../Components/FeatureRequestsPanel';
import FilterBar from '../Components/FilterBar';
import JobProgressBanner from '../Components/JobProgressBanner';
import RatingDistributionCard from '../Components/RatingDistributionCard';
import ReviewTimelineChart from '../Components/ReviewTimelineChart';
import SentimentPieChart from '../Components/SentimentPieChart';
import StatusBadge from '../Components/StatusBadge';
import StoreComparisonTable from '../Components/StoreComparisonTable';
import useAnalyticsStore from '../Stores/useAnalyticsStore';
import useJobStore from '../Stores/useJobStore';
import useProductStore from '../Stores/useProductStore';

function formatShortDate(value) {
  if (!value) return 'Not checked yet';
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? 'Not checked yet' : d.toLocaleDateString();
}

export default function DashboardPage() {
  const { productId: paramProductId } = useParams();
  const navigate = useNavigate();
  const [addStoreOpen, setAddStoreOpen] = useState(false);
  const [addFreshOpen, setAddFreshOpen] = useState(false);

  const { products, loading: loadingProducts, fetchProducts } = useProductStore();
  const {
    activeJob,
    polling,
    startingListingId,
    triggerRefresh,
    clearJob,
  } = useJobStore();
  const {
    analytics,
    filters,
    loadingAnalytics,
    error,
    setFilter,
    setFilters,
    resetFilters,
    fetchAnalytics,
  } = useAnalyticsStore();

  const resolvedProductId = paramProductId || products[0]?.productId || null;
  const product = products.find((p) => p.productId === resolvedProductId) || null;
  const stores = [...new Set((product?.listings || []).map((l) => l.store))];

  useEffect(() => {
    if (resolvedProductId) {
      fetchAnalytics(resolvedProductId).catch(() => {});
    }
  }, [
    resolvedProductId,
    filters.store,
    filters.rating,
    filters.from,
    filters.to,
    fetchAnalytics,
  ]);

  const handleRefreshListing = async (listingId, mode = 'next') => {
    try {
      await triggerRefresh(listingId, {
        mode,
        onComplete: (finalJob) => {
          fetchProducts().catch(() => {});
          if (resolvedProductId) {
            fetchAnalytics(resolvedProductId).catch(() => {});
          }
          if (finalJob.status === 'completed') {
            toast.success('Finished collecting and reading reviews.');
          } else if (finalJob.status === 'restricted') {
            toast.error('Store blocked access. Scraping stopped safely.');
          } else if (finalJob.status === 'paused') {
            toast('Job paused due to rate limit.');
          } else if (finalJob.status === 'failed') {
            toast.error(finalJob.failureReason || 'Job failed.');
          }
        },
      });
      toast.success('Started collecting reviews.');
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleSelectFeature = (featureName) => {
    setFilters({ feature: featureName, sentiment: '' });
    navigate(`/products/${resolvedProductId}/reviews`);
  };

  const handleSelectStrength = (featureName) => {
    setFilters({ feature: featureName, sentiment: 'positive' });
    navigate(`/products/${resolvedProductId}/reviews`);
  };

  const handleSelectRating = (starValue) => {
    setFilters({ rating: starValue, feature: '', sentiment: '' });
    navigate(`/products/${resolvedProductId}/reviews`);
  };

  if (!loadingProducts && products.length === 0) {
    return (
      <div className="mx-auto max-w-xl rounded-xl border border-[#E4E7E4] bg-white p-8 text-center">
        <h1 className="text-2xl font-bold tracking-tight text-[#141817]">
          Track your first product
        </h1>
        <p className="mt-2 text-sm text-[#4B5553]">
          Paste an Amazon India, Flipkart, Meesho, or Myntra product link to collect 50 reviews at
          a time, see top complaints in plain numbers, and read the exact feedback behind each count.
        </p>
        <button
          type="button"
          onClick={() => setAddFreshOpen(true)}
          className="mt-5 inline-flex items-center gap-2 rounded-lg bg-[#0D6E6E] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#095555]"
        >
          <Plus className="h-4 w-4" />
          Add your first product
        </button>

        <AddProductDrawer
          open={addFreshOpen}
          onClose={() => setAddFreshOpen(false)}
          onCreated={(newId) => navigate(`/products/${newId}`)}
        />
      </div>
    );
  }

  if (!resolvedProductId) {
    return (
      <div className="py-16 text-center text-sm text-[#5A6260]">
        Loading your workspace...
      </div>
    );
  }

  const coverage = analytics?.coverage || {};
  const sampleRating = analytics?.sampleRating || {};
  const sentiment = analytics?.sentimentDistribution || {};
  const totalAnalyzed = coverage.totalAnalyzed ?? 0;
  const totalSaved = coverage.totalSaved ?? 0;
  const requestCount = (analytics?.featureRequests || []).reduce((sum, r) => sum + r.count, 0);

  const hasActiveJob = activeJob?.status === 'active';
  const showJobBanner =
    activeJob && (!activeJob.productId || activeJob.productId === resolvedProductId);

  return (
    <div className="space-y-5">
      {/* Header & View Switch */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#141817]">
            {analytics?.name || product?.name || 'Product Overview'}
          </h1>
          <p className="mt-0.5 text-sm text-[#5A6260]">
            Model {analytics?.model || product?.model} · Variant{' '}
            {analytics?.variant || product?.variant}
          </p>
        </div>

        <div className="inline-flex rounded-lg border border-[#D4D8D4] bg-white p-1">
          <span className="rounded-md bg-[#E8F3F3] px-3 py-1.5 text-xs font-semibold text-[#0A4D4D]">
            Overview &amp; Complaints
          </span>
          <Link
            to={`/products/${resolvedProductId}/reviews`}
            className="rounded-md px-3 py-1.5 text-xs font-medium text-[#4B5553] transition hover:text-[#141817]"
          >
            All Reviews ({totalSaved})
          </Link>
        </div>
      </div>

      {/* Store Sources & Batch Controls */}
      {product && (
        <div className="rounded-xl border border-[#E4E7E4] bg-white px-5 py-3">
          <div className="divide-y divide-[#ECEEEB]">
            {product.listings.map((listing) => {
              const isBusy = startingListingId === listing.listingId;
              return (
                <div
                  key={listing.listingId}
                  className="flex flex-wrap items-center justify-between gap-3 py-2.5"
                >
                  <div className="flex min-w-0 flex-wrap items-center gap-2.5">
                    <span className="text-xs font-bold uppercase tracking-wide text-[#141817]">
                      {listing.store}
                    </span>
                    <StatusBadge status={listing.accessStatus} />
                    <span className="tabular-nums text-xs text-[#4B5553]">
                      {listing.coverage?.savedCount ?? 0} reviews · Checked{' '}
                      {formatShortDate(listing.lastCollectedAt)}
                    </span>
                    <a
                      href={listing.url}
                      target="_blank"
                      rel="noreferrer"
                      aria-label={`Open ${listing.store} listing`}
                      className="inline-flex items-center gap-1 text-xs font-medium text-[#0D6E6E] hover:underline"
                    >
                      View page
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {listing.hasMoreReviews || (listing.coverage?.pendingCount || 0) > 0 ? (
                      <>
                        <button
                          type="button"
                          disabled={hasActiveJob || isBusy}
                          onClick={() => handleRefreshListing(listing.listingId, 'next')}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-[#0D6E6E] px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-[#095555] disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          <RefreshCw className={`h-3.5 w-3.5 ${isBusy ? 'animate-spin' : ''}`} />
                          {isBusy ? 'Starting...' : 'Process next 50'}
                        </button>
                        <button
                          type="button"
                          disabled={hasActiveJob || isBusy}
                          onClick={() => handleRefreshListing(listing.listingId, 'from_start')}
                          className="rounded-lg border border-[#D4D8D4] bg-white px-2.5 py-1.5 text-xs font-medium text-[#4B5553] transition hover:bg-[#F6F7F5] disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          Re-check latest
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        disabled={hasActiveJob || isBusy}
                        onClick={() => handleRefreshListing(listing.listingId, 'next')}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#0D6E6E] px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-[#095555] disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        <RefreshCw className={`h-3.5 w-3.5 ${isBusy ? 'animate-spin' : ''}`} />
                        {isBusy ? 'Starting...' : 'Scrape & Analyze (50)'}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="border-t border-[#ECEEEB] pt-2.5 pb-0.5">
            <button
              type="button"
              onClick={() => setAddStoreOpen(true)}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0D6E6E] hover:underline"
            >
              <Plus className="h-3.5 w-3.5" />
              Attach another store link for this variant
            </button>
          </div>
        </div>
      )}

      {showJobBanner && (
        <JobProgressBanner
          job={activeJob}
          polling={polling}
          onRetry={handleRefreshListing}
          onDismiss={clearJob}
        />
      )}

      {/* Executive Summary Banner */}
      <ExecutiveSummaryCard
        summary={analytics?.executiveSummary}
        onSelectIssue={handleSelectFeature}
        onSelectStrength={handleSelectStrength}
      />

      {/* 5-Metric KPI Strip */}
      <div className="grid grid-cols-1 divide-y divide-[#ECEEEB] rounded-xl border border-[#E4E7E4] bg-white sm:grid-cols-2 lg:grid-cols-5 lg:divide-x lg:divide-y-0">
        <div className="px-5 py-4">
          <span className="text-xs font-medium text-[#5A6260]">Average rating</span>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="tabular-nums inline-flex items-center gap-1 text-2xl font-bold text-[#141817]">
              {sampleRating.average !== null && sampleRating.average !== undefined ? (
                <>
                  {sampleRating.average}
                  <Star className="h-4 w-4 fill-[#D97706] text-[#D97706]" />
                </>
              ) : (
                'N/A'
              )}
            </span>
            <span className="text-xs text-[#5A6260]">
              {sampleRating.ratingCount ?? 0} rated
            </span>
          </div>
        </div>

        <div className="px-5 py-4">
          <span className="text-xs font-medium text-[#5A6260]">Critical (1–2★ risk)</span>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="tabular-nums text-2xl font-bold text-[#B42318]">
              {sampleRating.criticalSharePct !== null && sampleRating.criticalSharePct !== undefined
                ? `${Math.round(sampleRating.criticalSharePct)}%`
                : 'N/A'}
            </span>
            <span className="text-xs text-[#5A6260]">low-star share</span>
          </div>
        </div>

        <div className="px-5 py-4">
          <span className="text-xs font-medium text-[#5A6260]">Happy buyers (4–5★)</span>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="tabular-nums text-2xl font-bold text-[#146C3B]">
              {sampleRating.promoterSharePct !== null && sampleRating.promoterSharePct !== undefined
                ? `${Math.round(sampleRating.promoterSharePct)}%`
                : 'N/A'}
            </span>
            <span className="text-xs text-[#5A6260]">4–5 star share</span>
          </div>
        </div>

        <div className="px-5 py-4">
          <span className="text-xs font-medium text-[#5A6260]">Reviews read by AI</span>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="tabular-nums text-2xl font-bold text-[#141817]">
              {totalAnalyzed}{' '}
              <span className="text-base font-medium text-[#5A6260]">of {totalSaved}</span>
            </span>
            {(coverage.flaggedCount ?? 0) > 0 && (
              <span className="text-xs font-medium text-[#92400E]">
                ({coverage.flaggedCount} flagged)
              </span>
            )}
          </div>
        </div>

        <div className="px-5 py-4">
          <span className="text-xs font-medium text-[#5A6260]">Buyer requests</span>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="tabular-nums text-2xl font-bold text-[#0D6E6E]">
              {requestCount}
            </span>
            <span className="text-xs text-[#5A6260]">improvement asks</span>
          </div>
        </div>
      </div>

      {/* Filters */}
      <FilterBar
        filters={filters}
        stores={stores}
        showFeatureAndSentiment={false}
        onChangeFilter={setFilter}
        onReset={resetFilters}
      />

      {error && (
        <div className="rounded-xl border border-[#F3C5C1] bg-[#FDF4F3] p-4 text-sm text-[#B42318]">
          {error}
        </div>
      )}

      {loadingAnalytics && !analytics ? (
        <div className="py-12 text-center text-sm text-[#5A6260]">Loading insights...</div>
      ) : (
        <>
          {/* Row 1: Topic Breakdown (7 cols) + Star Distribution & Overall Mood (5 cols) */}
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
            <div className="xl:col-span-7">
              <ComplaintBarChart
                features={analytics?.features || []}
                totalAnalyzed={totalAnalyzed}
                isAnalyzing={Boolean(showJobBanner && hasActiveJob)}
                onSelectFeature={handleSelectFeature}
              />
            </div>

            <div className="space-y-6 xl:col-span-5">
              <RatingDistributionCard
                ratingDistribution={analytics?.ratingDistribution}
                sampleRating={sampleRating}
                onSelectRating={handleSelectRating}
              />
              <SentimentPieChart
                sentimentDistribution={sentiment}
                features={analytics?.features || []}
              />
            </div>
          </div>

          {/* Row 2: Timeline (7 cols) + Customer Feature Requests (5 cols) */}
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
            <div className="xl:col-span-7">
              <ReviewTimelineChart timeline={analytics?.timeline || []} />
            </div>
            <div className="xl:col-span-5">
              <FeatureRequestsPanel
                requests={analytics?.featureRequests || []}
                onBrowseReviews={() => navigate(`/products/${resolvedProductId}/reviews`)}
              />
            </div>
          </div>

          {/* Row 3: Cross-Store Performance Breakdown */}
          {product && (
            <StoreComparisonTable
              product={product}
              storeBreakdown={analytics?.storeBreakdown || []}
            />
          )}
        </>
      )}

      <AddProductDrawer
        open={addStoreOpen}
        onClose={() => setAddStoreOpen(false)}
        prefillProduct={product}
        onCreated={() => fetchProducts().catch(() => {})}
      />
    </div>
  );
}
