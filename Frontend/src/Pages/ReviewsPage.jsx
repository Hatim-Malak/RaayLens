import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import FilterBar from '../Components/FilterBar';
import ReviewCard from '../Components/ReviewCard';
import useAnalyticsStore from '../Stores/useAnalyticsStore';
import useProductStore from '../Stores/useProductStore';

export default function ReviewsPage() {
  const { productId } = useParams();
  const [page, setPage] = useState(1);

  const { products } = useProductStore();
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
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#141817]">
            {product?.name || 'Customer Reviews'}
          </h1>
          <p className="mt-0.5 text-sm text-[#5A6260]">
            Showing {reviewsData.reviews.length} of {reviewsData.total} matching review
            {reviewsData.total === 1 ? '' : 's'}.
          </p>
        </div>

        <div className="inline-flex rounded-lg border border-[#D4D8D4] bg-white p-1">
          <Link
            to={`/products/${productId}`}
            className="rounded-md px-3 py-1.5 text-xs font-medium text-[#4B5553] transition hover:text-[#141817]"
          >
            Overview &amp; Complaints
          </Link>
          <span className="rounded-md bg-[#E8F3F3] px-3 py-1.5 text-xs font-semibold text-[#0A4D4D]">
            All Reviews ({reviewsData.total})
          </span>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <FilterBar
          filters={filters}
          stores={stores}
          showFeatureAndSentiment={true}
          onChangeFilter={handleFilterChange}
          onReset={handleReset}
        />

        {filters.feature && (
          <button
            type="button"
            onClick={() => handleFilterChange('feature', '')}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#E8F3F3] px-3 py-1 text-xs font-semibold text-[#0A4D4D] hover:bg-[#D7EBEB]"
          >
            Topic: {filters.feature}
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {error && (
        <div className="rounded-xl border border-[#F3C5C1] bg-[#FDF4F3] p-4 text-sm text-[#B42318]">
          {error}
        </div>
      )}

      <div className="rounded-xl border border-[#E4E7E4] bg-white p-6">
        {loadingReviews ? (
          <div className="py-12 text-center text-sm text-[#5A6260]">Loading reviews...</div>
        ) : reviewsData.reviews.length === 0 ? (
          <div className="py-12 text-center text-sm text-[#5A6260]">
            No reviews match the selected filters.
          </div>
        ) : (
          <div className="divide-y divide-[#ECEEEB]">
            {reviewsData.reviews.map((review) => (
              <ReviewCard key={review.reviewId} review={review} />
            ))}
          </div>
        )}
      </div>

      {reviewsData.total > reviewsData.limit && (
        <div className="flex items-center justify-between text-xs text-[#5A6260]">
          <span className="tabular-nums">
            Page {page} of {totalPages}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="inline-flex items-center gap-1 rounded-lg border border-[#D4D8D4] bg-white px-3 py-1.5 font-medium text-[#141817] hover:bg-[#F6F7F5] disabled:opacity-50"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
              Previous
            </button>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="inline-flex items-center gap-1 rounded-lg border border-[#D4D8D4] bg-white px-3 py-1.5 font-medium text-[#141817] hover:bg-[#F6F7F5] disabled:opacity-50"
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
