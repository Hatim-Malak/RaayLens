import { useEffect, useState } from 'react';
import { Link, useLocation, useMatch, useNavigate } from 'react-router-dom';
import { Menu, Plus, Search, ViewGrid, Xmark } from 'iconoir-react';
import useProductStore from '../Stores/useProductStore';
import AddProductDrawer from './AddProductDrawer';
import RaayLensLogo from './RaayLensLogo';

function getProductRailStatus(listings = []) {
  if (listings.some((l) => l.accessStatus === 'accessible')) {
    return { dot: 'bg-[#15803D]', label: 'Ready' };
  }
  if (listings.some((l) => l.accessStatus === 'restricted' || l.accessStatus === 'error')) {
    return { dot: 'bg-[#C93B2B]', label: 'Blocked' };
  }
  if (listings.some((l) => l.accessStatus === 'partial')) {
    return { dot: 'bg-[#D97706]', label: 'Partial' };
  }
  return { dot: 'bg-[#9AA3A0]', label: 'Not checked' };
}

export default function AppShell({ children }) {
  const detailMatch = useMatch('/products/:productId');
  const reviewsMatch = useMatch('/products/:productId/reviews');
  const routeProductId =
    detailMatch?.params?.productId || reviewsMatch?.params?.productId || null;
  const location = useLocation();
  const navigate = useNavigate();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [prefillProduct, setPrefillProduct] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');

  const { products, loading, health, fetchProducts, fetchHealth } = useProductStore();

  useEffect(() => {
    fetchHealth();
    fetchProducts().catch(() => {});
  }, [fetchHealth, fetchProducts]);

  const activeProductId =
    routeProductId || (location.pathname === '/' ? products[0]?.productId : null);

  const isBackendOnline = health?.status === 'ok';
  const isAiReady = health?.pythonService === 'connected';

  const openAddNew = () => {
    setPrefillProduct(null);
    setDrawerOpen(true);
    setMobileMenuOpen(false);
  };

  const trimmedQuery = searchQuery.trim().toLowerCase();
  const visibleProducts = trimmedQuery
    ? products.filter((p) => {
        const stores = (p.listings || []).map((l) => l.store).join(' ');
        return `${p.name} ${p.model || ''} ${stores}`.toLowerCase().includes(trimmedQuery);
      })
    : products;

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between bg-[#FAFBF9]">
      <div className="flex min-h-0 flex-1 flex-col">
        {/* Brand Header */}
        <div className="flex items-center justify-between border-b border-[#ECEEEB] bg-white px-5 py-4">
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
            className="rounded-lg p-1.5 text-[#4B5553] hover:bg-[#F2F4F2] lg:hidden"
          >
            <Xmark className="h-5 w-5" strokeWidth={1.8} />
          </button>
        </div>

        {/* Primary CTA + Quick Search */}
        <div className="space-y-3 border-b border-[#ECEEEB] px-4 py-3.5">
          <button
            type="button"
            onClick={openAddNew}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#0D6E6E] px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-[#095555]"
          >
            <Plus className="h-4 w-4" strokeWidth={2.2} />
            Add Product
          </button>

          {products.length > 3 && (
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#5A6260]"
                strokeWidth={1.8}
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Find tracked product..."
                aria-label="Filter tracked products"
                className="w-full rounded-lg border border-[#DCE0DC] bg-white py-2 pl-9 pr-3 text-[13px] text-[#141817] placeholder:text-[#68726F] focus:border-[#0D6E6E] focus:outline-none"
              />
            </div>
          )}
        </div>

        {/* Product List */}
        <div className="sidebar-scroll flex-1 overflow-y-auto px-3 pt-3">
          <div className="flex items-center justify-between px-2 pb-2">
            <p className="text-xs font-semibold text-[#4B5553]">Tracked Products</p>
            <span className="tabular-nums rounded-md bg-[#ECEEEB] px-1.5 py-0.5 text-xs font-semibold text-[#4B5553]">
              {products.length}
            </span>
          </div>

          {loading && products.length === 0 ? (
            <div className="space-y-2 pb-4" aria-busy="true" aria-label="Loading products">
              {[0, 1, 2, 3, 4].map((idx) => (
                <div
                  key={idx}
                  className="animate-pulse space-y-2 rounded-xl bg-white/80 px-3 py-3 ring-1 ring-[#ECEEEB]"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="h-4 w-36 rounded bg-[#ECEEEB]" />
                    <div className="h-4 w-7 rounded-full bg-[#ECEEEB]" />
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <div className="h-3 w-16 rounded bg-[#ECEEEB]" />
                    <div className="h-3 w-14 rounded bg-[#ECEEEB]" />
                  </div>
                </div>
              ))}
            </div>
          ) : products.length === 0 ? (
            <p className="px-2 py-4 text-sm text-[#5A6260]">
              No products yet. Add your first link above.
            </p>
          ) : visibleProducts.length === 0 ? (
            <p className="px-2 py-4 text-sm text-[#5A6260]">No matching products found.</p>
          ) : (
            <nav className="space-y-1.5 pb-4" aria-label="Products">
              {visibleProducts.map((product) => {
                const isSelected = activeProductId === product.productId;
                const listings = product.listings || [];
                const totalReviews = listings.reduce(
                  (sum, l) => sum + (l.coverage?.savedCount || 0),
                  0
                );
                const storeNames = listings.map((l) => l.store).join(' · ');
                const railStatus = getProductRailStatus(listings);

                return (
                  <Link
                    key={product.productId}
                    to={`/products/${product.productId}`}
                    onClick={() => setMobileMenuOpen(false)}
                    className={`block rounded-xl px-3 py-2.5 transition ${
                      isSelected
                        ? 'bg-white text-[#0A4D4D] shadow-sm ring-1 ring-[#0D6E6E]/30'
                        : 'text-[#141817] hover:bg-white/80 hover:ring-1 hover:ring-[#E4E7E4]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`truncate text-sm font-semibold ${
                          isSelected ? 'text-[#0A4D4D]' : 'text-[#141817]'
                        }`}
                      >
                        {product.name}
                      </span>
                      <span
                        className={`tabular-nums shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold ${
                          totalReviews > 0
                            ? 'bg-[#E2F2F1] text-[#0A4D4D]'
                            : 'bg-[#ECEEEB] text-[#5A6260]'
                        }`}
                      >
                        {totalReviews}
                      </span>
                    </div>

                    <div className="mt-1.5 flex items-center justify-between gap-2 text-xs">
                      <span className="truncate font-semibold uppercase tracking-wide text-[#4B5553]">
                        {storeNames || product.variant}
                      </span>
                      <span className="inline-flex shrink-0 items-center gap-1.5 text-[#5A6260]">
                        <span className={`h-1.5 w-1.5 rounded-full ${railStatus.dot}`} />
                        {railStatus.label}
                      </span>
                    </div>
                  </Link>
                );
              })}
            </nav>
          )}
        </div>
      </div>

      {/* Footer Navigation & Health */}
      <div className="space-y-2.5 border-t border-[#E4E7E4] bg-white px-3.5 py-3.5">
        <Link
          to="/products"
          onClick={() => setMobileMenuOpen(false)}
          className={`flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium transition ${
            location.pathname === '/products'
              ? 'bg-[#E8F3F3] font-semibold text-[#0A4D4D]'
              : 'text-[#2E3533] hover:bg-[#F2F4F2]'
          }`}
        >
          <ViewGrid className="h-4 w-4 shrink-0" strokeWidth={1.8} />
          All Products &amp; Links
        </Link>

        <div className="flex items-center gap-2.5 rounded-lg border border-[#ECEEEB] bg-[#FAFBF9] px-3 py-2 text-[13px] font-medium text-[#4B5553]">
          <span
            className={`h-2 w-2 shrink-0 rounded-full ${
              isBackendOnline && isAiReady
                ? 'bg-[#15803D]'
                : isBackendOnline
                  ? 'bg-[#D97706]'
                  : 'bg-[#B42318]'
            }`}
          />
          <span className="truncate">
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
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-[#E4E7E4] bg-white px-4 py-3 lg:hidden">
        <Link to="/" className="inline-flex items-center">
          <RaayLensLogo size={26} />
        </Link>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={openAddNew}
            className="inline-flex items-center gap-1 rounded-lg bg-[#0D6E6E] px-3 py-1.5 text-sm font-semibold text-white"
          >
            <Plus className="h-4 w-4" strokeWidth={2.2} />
            Add
          </button>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            aria-label="Open product switcher"
            className="rounded-lg border border-[#D4D8D4] p-1.5 text-[#2E3533]"
          >
            <Menu className="h-5 w-5" strokeWidth={1.8} />
          </button>
        </div>
      </header>

      <div className="flex min-h-screen">
        <aside className="hidden w-[280px] shrink-0 border-r border-[#E4E7E4] bg-[#FAFBF9] lg:sticky lg:top-0 lg:block lg:h-screen">
          {sidebarContent}
        </aside>

        {mobileMenuOpen && (
          <div className="fixed inset-0 z-40 flex lg:hidden">
            <div className="w-[290px] max-w-[85vw] border-r border-[#E4E7E4] bg-[#FAFBF9] shadow-xl">
              {sidebarContent}
            </div>
            <div
              className="flex-1 bg-[#141817]/30"
              onClick={() => setMobileMenuOpen(false)}
            />
          </div>
        )}

        <main className="min-w-0 flex-1 px-4 py-5 sm:px-6 lg:px-8 lg:py-6">
          <div className="mx-auto w-full max-w-[1640px]">{children}</div>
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
