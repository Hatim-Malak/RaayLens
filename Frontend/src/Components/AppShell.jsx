import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { LayoutGrid, Menu, Plus, X } from 'lucide-react';
import useProductStore from '../Stores/useProductStore';
import AddProductDrawer from './AddProductDrawer';
import RaayLensLogo from './RaayLensLogo';

export default function AppShell({ children }) {
  const { productId: routeProductId } = useParams();
  const location = useLocation();
  const navigate = useNavigate();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [prefillProduct, setPrefillProduct] = useState(null);

  const { products, health, fetchProducts, fetchHealth } = useProductStore();

  useEffect(() => {
    fetchHealth();
    fetchProducts().catch(() => {});
  }, [fetchHealth, fetchProducts]);

  // Active product: URL param if viewing a product, otherwise latest product on "/"
  const activeProductId =
    routeProductId || (location.pathname === '/' ? products[0]?.productId : null);

  const isBackendOnline = health?.status === 'ok';
  const isAiReady = health?.pythonService === 'connected';

  const openAddNew = () => {
    setPrefillProduct(null);
    setDrawerOpen(true);
    setMobileMenuOpen(false);
  };

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between bg-white">
      <div>
        <div className="flex items-center justify-between px-5 pt-5 pb-4">
          <Link
            to="/"
            onClick={() => setMobileMenuOpen(false)}
            className="inline-flex items-center"
          >
            <RaayLensLogo size={28} />
          </Link>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            aria-label="Close navigation"
            className="rounded-lg p-1 text-[#5A6260] hover:bg-[#F2F4F2] lg:hidden"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="px-4 pb-4">
          <button
            type="button"
            onClick={openAddNew}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#0D6E6E] px-3.5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#095555]"
          >
            <Plus className="h-4 w-4" />
            Add Product
          </button>
        </div>

        <div className="px-3">
          <p className="px-2 pb-2 text-xs font-semibold text-[#68726F]">
            Your Products
          </p>

          {products.length === 0 ? (
            <p className="px-2 py-3 text-xs text-[#68726F]">
              No products yet. Add your first link above.
            </p>
          ) : (
            <nav className="space-y-1" aria-label="Products">
              {products.map((product) => {
                const isSelected = activeProductId === product.productId;
                const totalReviews = (product.listings || []).reduce(
                  (sum, l) => sum + (l.coverage?.savedCount || 0),
                  0
                );
                const storeNames = (product.listings || [])
                  .map((l) => l.store)
                  .join(' · ');

                return (
                  <Link
                    key={product.productId}
                    to={`/products/${product.productId}`}
                    onClick={() => setMobileMenuOpen(false)}
                    className={`block rounded-lg px-3 py-2.5 transition ${
                      isSelected
                        ? 'bg-[#E8F3F3] text-[#0A4D4D]'
                        : 'text-[#2E3533] hover:bg-[#F2F4F2]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-sm font-semibold">{product.name}</span>
                      <span className="tabular-nums shrink-0 text-xs font-medium text-[#5A6260]">
                        {totalReviews}
                      </span>
                    </div>
                    <p className="mt-0.5 truncate text-xs uppercase tracking-wide text-[#68726F]">
                      {storeNames || product.variant}
                    </p>
                  </Link>
                );
              })}
            </nav>
          )}
        </div>
      </div>

      <div className="border-t border-[#E4E7E4] px-4 py-3.5">
        <Link
          to="/products"
          onClick={() => setMobileMenuOpen(false)}
          className={`flex items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium transition ${
            location.pathname === '/products'
              ? 'bg-[#E8F3F3] text-[#0A4D4D]'
              : 'text-[#4B5553] hover:bg-[#F2F4F2]'
          }`}
        >
          <LayoutGrid className="h-4 w-4" />
          All Products & Links
        </Link>

        <div className="mt-2.5 flex items-center gap-2 px-2.5 text-xs text-[#5A6260]">
          <span
            className={`h-2 w-2 rounded-full ${
              isBackendOnline && isAiReady
                ? 'bg-[#15803D]'
                : isBackendOnline
                  ? 'bg-[#D97706]'
                  : 'bg-[#B42318]'
            }`}
          />
          <span>
            {isBackendOnline && isAiReady
              ? 'Ready to scrape & analyze'
              : isBackendOnline
                ? 'API online · AI worker offline'
                : 'Backend server offline'}
          </span>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F6F7F5] text-[#141817]">
      {/* Mobile top bar */}
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-[#E4E7E4] bg-white px-4 py-3 lg:hidden">
        <Link to="/" className="inline-flex items-center">
          <RaayLensLogo size={24} />
        </Link>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={openAddNew}
            className="inline-flex items-center gap-1 rounded-lg bg-[#0D6E6E] px-3 py-1.5 text-xs font-semibold text-white"
          >
            <Plus className="h-3.5 w-3.5" />
            Add
          </button>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            aria-label="Open product switcher"
            className="rounded-lg border border-[#D4D8D4] p-1.5 text-[#2E3533]"
          >
            <Menu className="h-5 w-5" />
          </button>
        </div>
      </header>

      <div className="flex min-h-screen">
        {/* Desktop left rail */}
        <aside className="hidden w-64 shrink-0 border-r border-[#E4E7E4] bg-white lg:sticky lg:top-0 lg:block lg:h-screen">
          {sidebarContent}
        </aside>

        {/* Mobile drawer */}
        {mobileMenuOpen && (
          <div className="fixed inset-0 z-40 flex lg:hidden">
            <div className="w-72 max-w-[85vw] border-r border-[#E4E7E4] bg-white shadow-xl">
              {sidebarContent}
            </div>
            <div
              className="flex-1 bg-[#141817]/30"
              onClick={() => setMobileMenuOpen(false)}
            />
          </div>
        )}

        {/* Main workspace */}
        <main className="min-w-0 flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-7">
          <div className="mx-auto w-full max-w-[1600px]">{children}</div>
        </main>
      </div>

      <AddProductDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        prefillProduct={prefillProduct}
        onCreated={(newProductId) => navigate(`/products/${newProductId}`)}
      />
    </div>
  );
}
