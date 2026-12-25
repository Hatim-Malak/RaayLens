import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, BarChart3, ChevronLeft, ChevronRight } from 'lucide-react';
import FilterBar from '../Components/FilterBar';
import ReviewCard from '../Components/ReviewCard';
import useAnalyticsStore from '../Stores/useAnalyticsStore';
import useProductStore from '../Stores/useProductStore';

export default function ReviewsPage() {
  const { productId } = useParams();
  const [page, setPage] = useState(1);

  const { products, fetchProducts, fetchHealth } = useProductStore();
  const {
    reviewsData,
    filters,
    loadingReviews,
    error,
    setFilter,
    resetFilters,
    fetchReviews,
  } = useAnalyticsStore();

  const product = products.find((p) => p.productId === productId) || null;
  const stores = [...new Set((product?.listings || []).map((l) => l.store))];

  useEffect(() => {
    fetchHealth();
    if (products.length === 0) {
      fetchProducts().catch(() => {});
    }
  }, [fetchHealth, fetchProducts, products.length]);

  useEffect(() => {
    if (productId) {
      fetchReviews(productId, { page, limit: 20 }).catch(() => {});
    }
  }, [
    productId,
    page,
    filters.store,
    filters.rating,
    filters.feature,
    filters.sentiment,
    filters.from,
    filters.to,
    fetchReviews,
  ]);

  const handleFilterChange = (key, value) => {
    setPage(1);
    setFilter(key, value);
  };

  const handleReset = () => {
    setPage(1);
    resetFilters();
  };

  const totalPages = Math.max(1, Math.ceil((reviewsData.total || 0) / (reviewsData.limit || 20)));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Link
            to={`/products/${productId}`}
            className="mb-2 inline-flex items-center gap-1.5 text-xs font-medium text-indigo-600 hover:underline"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Dashboard
          </Link>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            {product?.name ? `${product.name} — Reviews` : 'Customer Reviews'}
          </h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Showing {reviewsData.reviews.length} of {reviewsData.total} matching review
            {reviewsData.total === 1 ? '' : 's'}.
          </p>
        </div>

        <Link
          to={`/products/${productId}`}
          className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 shadow-sm transition hover:bg-slate-50"
        >
          <BarChart3 className="h-4 w-4" />
          View Charts
        </Link>
      </div>

      <FilterBar
        filters={filters}
        stores={stores}
        showFeatureAndSentiment={true}
        onChangeFilter={handleFilterChange}
        onReset={handleReset}
      />

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
          {error}
        </div>
      )}

      {loadingReviews ? (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          Loading matching reviews...
        </div>
      ) : reviewsData.reviews.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
          No reviews match the selected filters.
        </div>
      ) : (
        <div className="space-y-4">
          {reviewsData.reviews.map((review) => (
            <ReviewCard key={review.reviewId} review={review} />
          ))}
        </div>
      )}

      {reviewsData.total > reviewsData.limit && (
        <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm">
          <span className="text-xs text-slate-500">
            Page {page} of {totalPages}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
              Prev
            </button>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              Next
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
