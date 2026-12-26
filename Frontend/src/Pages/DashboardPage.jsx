import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { OpenNewWindow, Plus, RefreshDouble, StarSolid } from 'iconoir-react';
import toast from 'react-hot-toast';
import AddProductDrawer from '../Components/AddProductDrawer';
import ComplaintBarChart from '../Components/ComplaintBarChart';
import { DashboardSkeleton } from '../Components/DashboardSkeleton';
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
    analyticsProductId,
    filters,
    loadingAnalytics,
    error,
    prepareForProduct,
    setFilter,
    setFilters,
    resetFilters,
    fetchAnalytics,
  } = useAnalyticsStore();

  const resolvedProductId = paramProductId || products[0]?.productId || null;
  const product = products.find((p) => p.productId === resolvedProductId) || null;
  const stores = [...new Set((product?.listings || []).map((l) => l.store))];

  useEffect(() => {
    if (!resolvedProductId) return;
    prepareForProduct(resolvedProductId);
    fetchAnalytics(resolvedProductId).catch(() => {});
  }, [
    resolvedProductId,
    filters.store,
    filters.rating,
    filters.from,
    filters.to,
    prepareForProduct,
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
    return <DashboardSkeleton />;
  }

  const isCurrentProductReady = Boolean(analytics && analyticsProductId === resolvedProductId);
  if (!isCurrentProductReady && !error) {
    return <DashboardSkeleton />;
  }

  const coverage = analytics?.coverage || {};
  const sampleRating = analytics?.sampleRating || {};
  const sentiment = analytics?.sentimentDistribution || {};
  const totalAnalyzed = coverage.totalAnalyzed ?? 0;
  const totalSaved = coverage.totalSaved ?? 0;
  const featureRequests = analytics?.featureRequests || [];
  const requestCount = featureRequests.reduce((sum, r) => sum + r.count, 0);

  const hasActiveJob = activeJob?.status === 'active';
  const showJobBanner =
    activeJob && (!activeJob.productId || activeJob.productId === resolvedProductId);

  return (
    <div className="space-y-6">
      {/* Unified Product Command Sheet */}
      <section className="overflow-hidden rounded-xl border border-[#E4E7E4] bg-white">
        {/* Header & View Switch */}
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#ECEEEB] px-5 py-4 sm:px-6">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-[#141817] sm:text-[26px]">
              {analytics?.name || product?.name || 'Product Overview'}
            </h1>
            <p className="mt-1 text-sm text-[#4B5553]">
              Model {analytics?.model || product?.model} · Variant{' '}
              {analytics?.variant || product?.variant}
            </p>
          </div>

          <div className="inline-flex rounded-lg border border-[#D4D8D4] bg-[#F8FAF9] p-1">
            <span className="rounded-md bg-white px-3.5 py-1.5 text-[13px] font-semibold text-[#0A4D4D] shadow-xs">
              Overview &amp; Complaints
            </span>
            <Link
              to={`/products/${resolvedProductId}/reviews`}
              className="rounded-md px-3.5 py-1.5 text-[13px] font-medium text-[#4B5553] transition hover:text-[#141817]"
            >
              All Reviews ({totalSaved})
            </Link>
          </div>
        </div>

        {/* Store Sources & Batch Controls */}
        {product && (
          <div className="divide-y divide-[#ECEEEB] border-b border-[#ECEEEB] bg-[#FAFBF9] px-5 sm:px-6">
            {product.listings.map((listing, idx) => {
              const isBusy = startingListingId === listing.listingId;
              return (
                <div
                  key={listing.listingId}
                  className="flex flex-wrap items-center justify-between gap-3 py-2.5"
                >
                  <div className="flex min-w-0 flex-wrap items-center gap-3">
                    <span className="text-[13px] font-bold uppercase tracking-wide text-[#141817]">
                      {listing.store}
                    </span>
                    <StatusBadge status={listing.accessStatus} />
                    <span className="tabular-nums text-[13px] text-[#4B5553]">
                      {listing.coverage?.savedCount ?? 0} reviews · Checked{' '}
                      {formatShortDate(listing.lastCollectedAt)}
                    </span>
                    <a
                      href={listing.url}
                      target="_blank"
                      rel="noreferrer"
                      aria-label={`Open ${listing.store} listing`}
                      className="inline-flex items-center gap-1 text-[13px] font-medium text-[#0D6E6E] hover:underline"
                    >
                      View page
                      <OpenNewWindow className="h-3.5 w-3.5" />
                    </a>
                    {idx === product.listings.length - 1 && (
                      <>
                        <span className="text-[#D4D8D4]">·</span>
                        <button
                          type="button"
                          onClick={() => setAddStoreOpen(true)}
                          className="inline-flex items-center gap-1 text-[13px] font-semibold text-[#0D6E6E] hover:underline"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          Attach another store link
                        </button>
                      </>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {listing.hasMoreReviews || (listing.coverage?.pendingCount || 0) > 0 ? (
                      <>
                        <button
                          type="button"
                          disabled={hasActiveJob || isBusy}
                          onClick={() => handleRefreshListing(listing.listingId, 'next')}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-[#0D6E6E] px-4 py-2 text-[13px] font-semibold text-white transition hover:bg-[#095555] disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          <RefreshDouble className={`h-4 w-4 ${isBusy ? 'animate-spin' : ''}`} />
                          {isBusy ? 'Starting...' : 'Process next 50'}
                        </button>
                        <button
                          type="button"
                          disabled={hasActiveJob || isBusy}
                          onClick={() => handleRefreshListing(listing.listingId, 'from_start')}
                          className="rounded-lg border border-[#D4D8D4] bg-white px-3 py-2 text-[13px] font-medium text-[#4B5553] transition hover:bg-[#F6F7F5] disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          Re-check latest
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        disabled={hasActiveJob || isBusy}
                        onClick={() => handleRefreshListing(listing.listingId, 'next')}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#0D6E6E] px-4 py-2 text-[13px] font-semibold text-white transition hover:bg-[#095555] disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        <RefreshDouble className={`h-4 w-4 ${isBusy ? 'animate-spin' : ''}`} />
                        {isBusy ? 'Starting...' : 'Scrape & Analyze (50)'}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Executive Summary Strip */}
        {analytics?.executiveSummary && (
          <div className="border-b border-[#ECEEEB]">
            <ExecutiveSummaryCard
              embedded={true}
              summary={analytics.executiveSummary}
              onSelectIssue={handleSelectFeature}
              onSelectStrength={handleSelectStrength}
            />
          </div>
        )}

        {/* 5-Metric KPI Strip */}
        <div className="grid grid-cols-2 divide-y divide-[#ECEEEB] border-b border-[#ECEEEB] sm:grid-cols-3 lg:grid-cols-5 lg:divide-x lg:divide-y-0">
          <div className="px-5 py-4 sm:px-6">
            <span className="text-[13px] font-medium text-[#4B5553]">Average rating</span>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="tabular-nums inline-flex items-center gap-1 text-[26px] font-bold text-[#141817]">
                {sampleRating.average !== null && sampleRating.average !== undefined ? (
                  <>
                    {sampleRating.average}
                    <StarSolid className="h-4 w-4 text-[#D97706]" />
                  </>
                ) : (
                  'N/A'
                )}
              </span>
              <span className="text-[13px] text-[#5A6260]">
                {sampleRating.ratingCount ?? 0} rated
              </span>
            </div>
          </div>

          <div className="px-5 py-4">
            <span className="text-[13px] font-medium text-[#4B5553]">Critical (1–2★ risk)</span>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="tabular-nums text-[26px] font-bold text-[#B42318]">
                {sampleRating.criticalSharePct !== null &&
                sampleRating.criticalSharePct !== undefined
                  ? `${Math.round(sampleRating.criticalSharePct)}%`
                  : 'N/A'}
              </span>
              <span className="text-[13px] text-[#5A6260]">low-star share</span>
            </div>
          </div>

          <div className="px-5 py-4">
            <span className="text-[13px] font-medium text-[#4B5553]">Happy buyers (4–5★)</span>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="tabular-nums text-[26px] font-bold text-[#146C3B]">
                {sampleRating.promoterSharePct !== null &&
                sampleRating.promoterSharePct !== undefined
                  ? `${Math.round(sampleRating.promoterSharePct)}%`
                  : 'N/A'}
              </span>
              <span className="text-[13px] text-[#5A6260]">4–5 star share</span>
            </div>
          </div>

          <div className="px-5 py-4">
            <span className="text-[13px] font-medium text-[#4B5553]">Reviews read by AI</span>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="tabular-nums text-[26px] font-bold text-[#141817]">
                {totalAnalyzed}{' '}
                <span className="text-base font-medium text-[#4B5553]">of {totalSaved}</span>
              </span>
              {(coverage.flaggedCount ?? 0) > 0 && (
                <span className="text-[13px] font-medium text-[#92400E]">
                  ({coverage.flaggedCount} flagged)
                </span>
              )}
            </div>
          </div>

          <div className="px-5 py-4 sm:px-6">
            <span className="text-[13px] font-medium text-[#4B5553]">Buyer requests</span>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="tabular-nums text-[26px] font-bold text-[#0D6E6E]">
                {requestCount}
              </span>
              <span className="text-[13px] text-[#5A6260]">improvement asks</span>
            </div>
          </div>
        </div>

        {/* Inline Filter Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-3 bg-[#FAFBF9] px-5 py-3 sm:px-6">
          <span className="text-[13px] font-medium text-[#4B5553]">Filter insights</span>
          <FilterBar
            filters={filters}
            stores={stores}
            showFeatureAndSentiment={false}
            onChangeFilter={setFilter}
            onReset={resetFilters}
          />
        </div>
      </section>

      {showJobBanner && (
        <JobProgressBanner
          job={activeJob}
          polling={polling}
          onRetry={handleRefreshListing}
          onDismiss={clearJob}
        />
      )}

      {error && (
        <div className="rounded-xl border border-[#F3C5C1] bg-[#FDF4F3] p-4 text-sm text-[#B42318]">
          {error}
        </div>
      )}

      {!isCurrentProductReady ? (
        <DashboardSkeleton />
      ) : (
        <div
          key={resolvedProductId}
          className={`space-y-6 transition-opacity duration-150 ${
            loadingAnalytics ? 'opacity-60' : 'opacity-100'
          }`}
        >
          {/* Row 1: Primary Visual Analytics Triad (Star Breakdown + Mood Donut + Activity Timeline) */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2 xl:grid-cols-12">
            <div className="lg:col-span-1 xl:col-span-4">
              <RatingDistributionCard
                ratingDistribution={analytics?.ratingDistribution}
                sampleRating={sampleRating}
                onSelectRating={handleSelectRating}
              />
            </div>

            <div className="lg:col-span-1 xl:col-span-4">
              <SentimentPieChart
                sentimentDistribution={sentiment}
                features={analytics?.features || []}
              />
            </div>

            <div className="lg:col-span-2 xl:col-span-4">
              <ReviewTimelineChart timeline={analytics?.timeline || []} />
            </div>
          </div>

          {/* Row 2: Full-Width 2-Column Topic Breakdown Matrix (never creates side void) */}
          <ComplaintBarChart
            key={resolvedProductId}
            features={analytics?.features || []}
            totalAnalyzed={totalAnalyzed}
            isAnalyzing={Boolean(showJobBanner && hasActiveJob)}
            onSelectFeature={handleSelectFeature}
          />

          {/* Row 3: Customer Feature Requests (when present) + Store Breakdown */}
          {featureRequests.length > 0 ? (
            <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
              <div className="xl:col-span-5">
                <FeatureRequestsPanel
                  requests={featureRequests}
                  onBrowseReviews={() => navigate(`/products/${resolvedProductId}/reviews`)}
                />
              </div>
              {product && (
                <div className="xl:col-span-7">
                  <StoreComparisonTable
                    product={product}
                    storeBreakdown={analytics?.storeBreakdown || []}
                  />
                </div>
              )}
            </div>
          ) : (
            product && (
              <StoreComparisonTable
                product={product}
                storeBreakdown={analytics?.storeBreakdown || []}
              />
            )
          )}
        </div>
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
