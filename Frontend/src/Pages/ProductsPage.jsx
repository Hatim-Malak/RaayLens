import { useState } from 'react';
import { Plus } from 'iconoir-react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import AddProductDrawer from '../Components/AddProductDrawer';
import { ProductsListSkeleton } from '../Components/DashboardSkeleton';
import JobProgressBanner from '../Components/JobProgressBanner';
import ProductCard from '../Components/ProductCard';
import useJobStore from '../Stores/useJobStore';
import useProductStore from '../Stores/useProductStore';

export default function ProductsPage() {
  const navigate = useNavigate();
  const [drawerOpen, setDrawerOpen] = useState(false);

  const { products, loading, error, fetchProducts } = useProductStore();
  const {
    activeJob,
    polling,
    startingListingId,
    triggerRefresh,
    clearJob,
  } = useJobStore();

  const handleRefreshListing = async (listingId, mode = 'next') => {
    try {
      await triggerRefresh(listingId, {
        mode,
        onComplete: (finalJob) => {
          fetchProducts().catch(() => {});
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

  const hasActiveJob = activeJob?.status === 'active';

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#141817] sm:text-[26px]">
            All Products &amp; Links
          </h1>
          <p className="mt-1 text-sm text-[#4B5553]">
            Manage store listings across Amazon India, Flipkart, Meesho, and Myntra (50 reviews per batch).
          </p>
        </div>

        <button
          type="button"
          onClick={() => setDrawerOpen(true)}
          className="inline-flex items-center gap-2 rounded-lg bg-[#0D6E6E] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#095555]"
        >
          <Plus className="h-4 w-4" />
          Add Product
        </button>
      </div>

      <JobProgressBanner
        job={activeJob}
        polling={polling}
        onRetry={handleRefreshListing}
        onDismiss={clearJob}
      />

      {error && (
        <div className="rounded-xl border border-[#F3C5C1] bg-[#FDF4F3] p-4 text-sm text-[#B42318]">
          {error}
        </div>
      )}

      {loading && products.length === 0 ? (
        <ProductsListSkeleton />
      ) : products.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[#D4D8D4] bg-white p-10 text-center text-sm text-[#5A6260]">
          No products added yet. Click <strong>Add Product</strong> above to start.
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

      <AddProductDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        onCreated={(newId) => navigate(`/products/${newId}`)}
      />
    </div>
  );
}
