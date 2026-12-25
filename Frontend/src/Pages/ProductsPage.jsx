import { useEffect } from 'react';
import toast from 'react-hot-toast';
import AddProductForm from '../Components/AddProductForm';
import JobProgressBanner from '../Components/JobProgressBanner';
import ProductCard from '../Components/ProductCard';
import useJobStore from '../Stores/useJobStore';
import useProductStore from '../Stores/useProductStore';

export default function ProductsPage() {
  const { products, loading, error, fetchProducts, fetchHealth } = useProductStore();
  const {
    activeJob,
    polling,
    startingListingId,
    triggerRefresh,
    clearJob,
  } = useJobStore();

  useEffect(() => {
    fetchHealth();
    fetchProducts().catch(() => {});
  }, [fetchHealth, fetchProducts]);

  const handleRefreshListing = async (listingId) => {
    try {
      await triggerRefresh(listingId, {
        onComplete: (finalJob) => {
          fetchProducts().catch(() => {});
          if (finalJob.status === 'completed') {
            toast.success('Collection and AI analysis completed!');
          } else if (finalJob.status === 'restricted') {
            toast.error('Store blocked access. Scraping stopped cleanly.');
          } else if (finalJob.status === 'paused') {
            toast('Job paused due to rate limit.', { icon: '⏸️' });
          } else if (finalJob.status === 'failed') {
            toast.error(finalJob.failureReason || 'Job failed.');
          }
        },
      });
      toast.success('Background job started.');
    } catch (err) {
      toast.error(err.message);
    }
  };

  const hasActiveJob = activeJob?.status === 'active';

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Tracked Products</h1>
        <p className="mt-1 text-sm text-slate-600">
          Add a product with its store link, run live collection + LangGraph analysis, and open the dashboard.
        </p>
      </div>

      <AddProductForm />

      <JobProgressBanner
        job={activeJob}
        polling={polling}
        onRetry={handleRefreshListing}
        onDismiss={clearJob}
      />

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
          {error}
        </div>
      )}

      {loading && products.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          Loading saved products...
        </div>
      ) : products.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
          No products added yet. Use the form above to add your first store listing.
        </div>
      ) : (
        <div className="space-y-4">
          {products.map((product) => (
            <ProductCard
              key={product.productId}
              product={product}
              onRefreshListing={handleRefreshListing}
              busyListingId={startingListingId}
              hasActiveJob={hasActiveJob}
            />
          ))}
        </div>
      )}
    </div>
  );
}
