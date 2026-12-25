import { useState } from 'react';
import { PlusCircle } from 'lucide-react';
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

export default function AddProductForm() {
  const [form, setForm] = useState(INITIAL_FORM);
  const createProduct = useProductStore((state) => state.createProduct);
  const submitting = useProductStore((state) => state.submitting);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.name.trim() || !form.model.trim() || !form.variant.trim() || !form.url.trim()) {
      toast.error('Please fill in product name, model, variant, and store URL.');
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
          ? 'Product listing saved. Click Scrape & Analyze to collect reviews.'
          : 'Listing already exists for this product.'
      );
      setForm(INITIAL_FORM);
    } catch (err) {
      toast.error(err.message);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
    >
      <div className="mb-4 flex items-center gap-2">
        <PlusCircle className="h-5 w-5 text-indigo-600" />
        <h2 className="text-base font-semibold text-slate-900">
          Add Product or Attach Store Listing
        </h2>
      </div>

      <p className="mb-4 text-xs text-slate-500">
        Enter the exact model and variant so listings from multiple stores are grouped accurately.
        Only approved public store links are scraped; blocked sites stop cleanly.
      </p>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-700">
            Product Name *
          </label>
          <input
            type="text"
            name="name"
            value={form.name}
            onChange={handleChange}
            placeholder="e.g. boAt Rockerz Plus 435"
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
            required
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-slate-700">
            Model *
          </label>
          <input
            type="text"
            name="model"
            value={form.model}
            onChange={handleChange}
            placeholder="e.g. Rockerz-435"
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
            required
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-slate-700">
            Variant *
          </label>
          <input
            type="text"
            name="variant"
            value={form.variant}
            onChange={handleChange}
            placeholder="e.g. Starry Night"
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
            required
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-slate-700">
            Store *
          </label>
          <select
            name="store"
            value={form.store}
            onChange={handleChange}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
          >
            <option value="amazon">Amazon India</option>
            <option value="flipkart">Flipkart</option>
          </select>
        </div>

        <div className="sm:col-span-2 lg:col-span-2">
          <label className="mb-1 block text-xs font-medium text-slate-700">
            Product Listing URL *
          </label>
          <input
            type="url"
            name="url"
            value={form.url}
            onChange={handleChange}
            placeholder="https://www.amazon.in/dp/B0HKMXV1HX"
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
            required
          />
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <div className="w-full sm:w-64">
          <input
            type="text"
            name="externalListingId"
            value={form.externalListingId}
            onChange={handleChange}
            placeholder="Optional ASIN / Listing ID (e.g. B0HKMXV1HX)"
            className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
          />
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white shadow-sm transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
        >
          <PlusCircle className="h-4 w-4" />
          {submitting ? 'Saving...' : 'Save Listing'}
        </button>
      </div>
    </form>
  );
}
