import { useEffect } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, MessageSquareText } from 'lucide-react';
import ComplaintBarChart from '../Components/ComplaintBarChart';
import FilterBar from '../Components/FilterBar';
import MetricSummaryCards from '../Components/MetricSummaryCards';
import SentimentPieChart from '../Components/SentimentPieChart';
import StoreComparisonTable from '../Components/StoreComparisonTable';
import useAnalyticsStore from '../Stores/useAnalyticsStore';
import useProductStore from '../Stores/useProductStore';

export default function DashboardPage() {
  const { productId } = useParams();
  const navigate = useNavigate();

  const { products, fetchProducts, fetchHealth } = useProductStore();
  const {
    analytics,
    filters,
    loadingAnalytics,
    error,
    setFilter,
    resetFilters,
    fetchAnalytics,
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
      fetchAnalytics(productId).catch(() => {});
    }
  }, [
    productId,
    filters.store,
    filters.rating,
    filters.from,
    filters.to,
    fetchAnalytics,
  ]);

  const handleSelectFeature = (featureName) => {
    setFilter('feature', featureName);
    navigate(`/products/${productId}/reviews`);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Link
            to="/"
            className="mb-2 inline-flex items-center gap-1.5 text-xs font-medium text-indigo-600 hover:underline"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Products
          </Link>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            {analytics?.name || product?.name || 'Product Dashboard'}
          </h1>
          <p className="mt-0.5 text-sm text-slate-500">
            {(analytics?.model || product?.model) && (
              <>
                Model: {analytics?.model || product?.model} · Variant:{' '}
                {analytics?.variant || product?.variant}
              </>
            )}
          </p>
        </div>

        <Link
          to={`/products/${productId}/reviews`}
          className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white shadow-sm transition hover:bg-indigo-700"
        >
          <MessageSquareText className="h-4 w-4" />
          Browse Reviews
        </Link>
      </div>

      <FilterBar
        filters={filters}
        stores={stores}
        showFeatureAndSentiment={false}
        onChangeFilter={setFilter}
        onReset={resetFilters}
      />

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
          {error}
        </div>
      )}

      {loadingAnalytics && !analytics ? (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          Loading dashboard metrics...
        </div>
      ) : (
        <>
          <MetricSummaryCards analytics={analytics} />

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <ComplaintBarChart
              features={analytics?.features || []}
              totalAnalyzed={analytics?.coverage?.totalAnalyzed || 0}
              onSelectFeature={handleSelectFeature}
            />
            <SentimentPieChart
              sentimentDistribution={analytics?.sentimentDistribution || {}}
              features={analytics?.features || []}
            />
          </div>

          {product && <StoreComparisonTable product={product} />}
        </>
      )}
    </div>
  );
}
