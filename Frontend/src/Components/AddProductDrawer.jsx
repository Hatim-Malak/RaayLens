import { useEffect, useMemo, useState } from 'react';
import { ChevronDown, ChevronUp, X } from 'lucide-react';
import toast from 'react-hot-toast';
import useAnalyticsStore from '../Stores/useAnalyticsStore';
import useJobStore from '../Stores/useJobStore';
import useProductStore from '../Stores/useProductStore';

function previewUrlDetails(rawUrl) {
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;

  try {
    const parsed = new URL(trimmed);
    const host = parsed.hostname.toLowerCase();
    const segments = parsed.pathname.split('/').filter(Boolean);

    if (host === 'amazon.in' || host === 'www.amazon.in') {
      const dpIdx = segments.findIndex(
        (s) => s.toLowerCase() === 'dp' || s.toLowerCase() === 'product-reviews'
      );
      const asin = dpIdx >= 0 && segments[dpIdx + 1] ? segments[dpIdx + 1].toUpperCase() : null;
      return {
        supported: true,
        storeLabel: 'Amazon India',
        id: asin,
      };
    }

    if (host === 'flipkart.com' || host === 'www.flipkart.com') {
      const pid = parsed.searchParams.get('pid');
      return {
        supported: true,
        storeLabel: 'Flipkart',
        id: pid,
      };
    }

    if (host === 'meesho.com' || host === 'www.meesho.com') {
      const pIdx = segments.findIndex((s) => s.toLowerCase() === 'p');
      const code = pIdx >= 0 && segments[pIdx + 1] ? segments[pIdx + 1].toUpperCase() : null;
      return {
        supported: true,
        storeLabel: 'Meesho',
        id: code,
      };
    }

    if (host === 'myntra.com' || host === 'www.myntra.com') {
      const numSeg = segments.find((s) => /^\d{5,}$/.test(s)) || null;
      return {
        supported: true,
        storeLabel: 'Myntra',
        id: numSeg,
      };
    }

    return { supported: false };
  } catch {
    return null;
  }
}

export default function AddProductDrawer({ open, onClose, onCreated, prefillProduct }) {
  const [url, setUrl] = useState('');
  const [showDetails, setShowDetails] = useState(false);
  const [name, setName] = useState('');
  const [model, setModel] = useState('');
  const [variant, setVariant] = useState('');

  const createProduct = useProductStore((state) => state.createProduct);
  const fetchProducts = useProductStore((state) => state.fetchProducts);
  const submitting = useProductStore((state) => state.submitting);
  const triggerRefresh = useJobStore((state) => state.triggerRefresh);
  const fetchAnalytics = useAnalyticsStore((state) => state.fetchAnalytics);

  useEffect(() => {
    if (open && prefillProduct) {
      setUrl('');
      setName(prefillProduct.name || '');
      setModel(prefillProduct.model || '');
      setVariant(prefillProduct.variant || '');
      setShowDetails(false);
    } else if (open) {
      setUrl('');
      setName('');
      setModel('');
      setVariant('');
      setShowDetails(false);
    }
  }, [open, prefillProduct]);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  const urlInfo = useMemo(() => previewUrlDetails(url), [url]);

  if (!open) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!url.trim()) {
      toast.error('Please paste a product link.');
      return;
    }

    try {
      const result = await createProduct({
        url: url.trim(),
        name: name.trim() || undefined,
        model: model.trim() || undefined,
        variant: variant.trim() || undefined,
      });

      const productId = result.product?.productId;
      onClose();
      if (productId) {
        onCreated?.(productId);
      }

      if (result.listingId) {
        try {
          await triggerRefresh(result.listingId, {
            onComplete: (finalJob) => {
              fetchProducts().catch(() => {});
              if (productId) {
                fetchAnalytics(productId).catch(() => {});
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
          toast.success('Product added — collecting & analyzing reviews now.');
        } catch (refreshErr) {
          toast(
            `Product saved. ${refreshErr.message || 'Click Scrape & Analyze to start.'}`
          );
        }
      }
    } catch (err) {
      toast.error(err.message);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-[#141817]/30 backdrop-blur-[2px]">
      <div
        className="flex h-full w-full max-w-md flex-col bg-white shadow-2xl"
        role="dialog"
        aria-modal="true"
        aria-labelledby="add-product-title"
      >
        <div className="flex items-center justify-between border-b border-[#E4E7E4] px-6 py-4">
          <div>
            <h2 id="add-product-title" className="text-lg font-semibold text-[#141817]">
              {prefillProduct ? 'Attach another store link' : 'Add a product'}
            </h2>
            <p className="text-xs text-[#5A6260]">
              Paste an Amazon India, Flipkart, Meesho, or Myntra link — processes 50 reviews per run to save AI tokens.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close panel"
            className="rounded-lg p-1.5 text-[#5A6260] hover:bg-[#F2F4F2] hover:text-[#141817]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-1 flex-col justify-between overflow-y-auto p-6">
          <div className="space-y-4">
            <div>
              <label htmlFor="product-url-input" className="mb-1.5 block text-xs font-semibold text-[#2E3533]">
                Product link
              </label>
              <input
                id="product-url-input"
                type="url"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="https://www.amazon.in/dp/B0HKMXV1HX"
                className="w-full rounded-lg border border-[#D4D8D4] bg-white px-3 py-2.5 text-sm text-[#141817] placeholder:text-[#8A9390] focus:border-[#0D6E6E] focus:outline-none"
                autoFocus
                required
              />

              {urlInfo?.supported && (
                <p className="mt-2 text-xs font-medium text-[#146C3B]">
                  Detected: {urlInfo.storeLabel}
                  {urlInfo.id ? ` · ID ${urlInfo.id}` : ''}
                </p>
              )}
              {urlInfo && !urlInfo.supported && (
                <p className="mt-2 text-xs font-medium text-[#B42318]">
                  Supported links: Amazon India, Flipkart, Meesho, and Myntra.
                </p>
              )}
            </div>

            {prefillProduct && (
              <div className="rounded-lg bg-[#F6F7F5] px-3.5 py-2.5 text-xs text-[#4B5553]">
                Attaching to <strong className="text-[#141817]">{prefillProduct.name}</strong> ({prefillProduct.model} · {prefillProduct.variant})
              </div>
            )}

            <div className="pt-1">
              <button
                type="button"
                onClick={() => setShowDetails((v) => !v)}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#5A6260] hover:text-[#141817]"
              >
                {showDetails ? (
                  <ChevronUp className="h-3.5 w-3.5" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5" />
                )}
                Customize product name or variant (optional)
              </button>

              {showDetails && (
                <div className="mt-3 space-y-3 border-t border-[#ECEEEB] pt-3">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-[#4B5553]">
                      Product name
                    </label>
                    <input
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Auto-detected from link & page"
                      className="w-full rounded-lg border border-[#D4D8D4] bg-white px-3 py-2 text-sm text-[#141817] placeholder:text-[#8A9390] focus:border-[#0D6E6E] focus:outline-none"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="mb-1 block text-xs font-medium text-[#4B5553]">
                        Model
                      </label>
                      <input
                        type="text"
                        value={model}
                        onChange={(e) => setModel(e.target.value)}
                        placeholder="Auto-detected"
                        className="w-full rounded-lg border border-[#D4D8D4] bg-white px-3 py-2 text-sm text-[#141817] placeholder:text-[#8A9390] focus:border-[#0D6E6E] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-[#4B5553]">
                        Variant
                      </label>
                      <input
                        type="text"
                        value={variant}
                        onChange={(e) => setVariant(e.target.value)}
                        placeholder="Default"
                        className="w-full rounded-lg border border-[#D4D8D4] bg-white px-3 py-2 text-sm text-[#141817] placeholder:text-[#8A9390] focus:border-[#0D6E6E] focus:outline-none"
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="mt-6 flex items-center justify-end gap-3 border-t border-[#E4E7E4] pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg px-4 py-2 text-sm font-medium text-[#4B5553] hover:bg-[#F2F4F2]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting || (urlInfo !== null && !urlInfo.supported)}
              className="rounded-lg bg-[#0D6E6E] px-5 py-2 text-sm font-semibold text-white transition hover:bg-[#095555] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting ? 'Starting...' : 'Add & Analyze'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
