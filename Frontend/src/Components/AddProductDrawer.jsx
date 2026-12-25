import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import toast from 'react-hot-toast';
import useProductStore from '../Stores/useProductStore';

const INITIAL_FORM = {
  name: '',
  model: '',
  variant: '',
  store: 'amazon',
  url: '',
  externalListingId: '',
};

export default function AddProductDrawer({ open, onClose, onCreated, prefillProduct }) {
  const [form, setForm] = useState(INITIAL_FORM);
  const createProduct = useProductStore((state) => state.createProduct);
  const submitting = useProductStore((state) => state.submitting);

  useEffect(() => {
    if (open && prefillProduct) {
      setForm({
        name: prefillProduct.name || '',
        model: prefillProduct.model || '',
        variant: prefillProduct.variant || '',
        store: prefillProduct.listings?.some((l) => l.store === 'amazon') ? 'flipkart' : 'amazon',
        url: '',
        externalListingId: '',
      });
    } else if (open && !prefillProduct) {
      setForm(INITIAL_FORM);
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

  if (!open) return null;

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.name.trim() || !form.model.trim() || !form.variant.trim() || !form.url.trim()) {
      toast.error('Please enter product name, model, variant, and store link.');
      return;
    }

    try {
      const result = await createProduct({
        name: form.name.trim(),
        model: form.model.trim(),
        variant: form.variant.trim(),
        store: form.store,
        url: form.url.trim(),
        externalListingId: form.externalListingId.trim() || undefined,
      });

      toast.success(
        result.created
          ? 'Product added. Click Scrape & Analyze to collect reviews.'
          : 'This store link is already attached.'
      );
      onClose();
      if (result.product?.productId) {
        onCreated?.(result.product.productId);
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
              {prefillProduct ? 'Add another store link' : 'Add a product'}
            </h2>
            <p className="text-xs text-[#5A6260]">
              Paste an Amazon India or Flipkart link to track customer reviews.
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
              <label className="mb-1.5 block text-xs font-semibold text-[#2E3533]">
                Product name
              </label>
              <input
                type="text"
                name="name"
                value={form.name}
                onChange={handleChange}
                placeholder="e.g. boAt Rockerz Plus 435"
                className="w-full rounded-lg border border-[#D4D8D4] bg-white px-3 py-2 text-sm text-[#141817] placeholder:text-[#8A9390] focus:border-[#0D6E6E] focus:outline-none"
                required
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[#2E3533]">
                  Model
                </label>
                <input
                  type="text"
                  name="model"
                  value={form.model}
                  onChange={handleChange}
                  placeholder="e.g. Rockerz-435"
                  className="w-full rounded-lg border border-[#D4D8D4] bg-white px-3 py-2 text-sm text-[#141817] placeholder:text-[#8A9390] focus:border-[#0D6E6E] focus:outline-none"
                  required
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[#2E3533]">
                  Variant
                </label>
                <input
                  type="text"
                  name="variant"
                  value={form.variant}
                  onChange={handleChange}
                  placeholder="e.g. Starry Night"
                  className="w-full rounded-lg border border-[#D4D8D4] bg-white px-3 py-2 text-sm text-[#141817] placeholder:text-[#8A9390] focus:border-[#0D6E6E] focus:outline-none"
                  required
                />
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[#2E3533]">
                Store
              </label>
              <select
                name="store"
                value={form.store}
                onChange={handleChange}
                className="w-full rounded-lg border border-[#D4D8D4] bg-white px-3 py-2 text-sm text-[#141817] focus:border-[#0D6E6E] focus:outline-none"
              >
                <option value="amazon">Amazon India</option>
                <option value="flipkart">Flipkart</option>
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[#2E3533]">
                Product page link
              </label>
              <input
                type="url"
                name="url"
                value={form.url}
                onChange={handleChange}
                placeholder="https://www.amazon.in/dp/B0HKMXV1HX"
                className="w-full rounded-lg border border-[#D4D8D4] bg-white px-3 py-2 text-sm text-[#141817] placeholder:text-[#8A9390] focus:border-[#0D6E6E] focus:outline-none"
                required
              />
              <p className="mt-1.5 text-xs text-[#5A6260]">
                Tip: Using the exact model & variant lets you compare stores side-by-side. Blocked stores stop safely without bypassing checks.
              </p>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#5A6260]">
                Store product ID (optional)
              </label>
              <input
                type="text"
                name="externalListingId"
                value={form.externalListingId}
                onChange={handleChange}
                placeholder="e.g. B0HKMXV1HX"
                className="w-full rounded-lg border border-[#D4D8D4] bg-white px-3 py-2 text-sm text-[#141817] placeholder:text-[#8A9390] focus:border-[#0D6E6E] focus:outline-none"
              />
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
              disabled={submitting}
              className="rounded-lg bg-[#0D6E6E] px-5 py-2 text-sm font-semibold text-white transition hover:bg-[#095555] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting ? 'Saving...' : 'Save Product'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
