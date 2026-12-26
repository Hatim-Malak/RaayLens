const ALLOWED_STORES = [
  { store: 'amazon', hosts: ['amazon.in', 'www.amazon.in'] },
  { store: 'flipkart', hosts: ['flipkart.com', 'www.flipkart.com'] },
  { store: 'meesho', hosts: ['meesho.com', 'www.meesho.com'] },
  { store: 'myntra', hosts: ['myntra.com', 'www.myntra.com'] },
];

function titleCaseWords(slug) {
  return slug
    .split(/[-_+]+/)
    .map((part) => part.trim())
    .filter(Boolean)
    .slice(0, 8)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

/**
 * Derive store, clean URL, externalListingId, and fallback name/model/variant
 * directly from a pasted Amazon India, Flipkart, Meesho, or Myntra URL.
 * @param {string} rawUrl
 */
function parseProductUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') {
    const err = new Error('Product URL is required');
    err.statusCode = 400;
    throw err;
  }

  let parsed;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    const err = new Error('Please enter a valid product link (starting with https://)');
    err.statusCode = 400;
    throw err;
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    const err = new Error('Product link must start with http:// or https://');
    err.statusCode = 400;
    throw err;
  }

  const host = parsed.hostname.toLowerCase();
  const matched = ALLOWED_STORES.find((entry) => entry.hosts.includes(host));
  if (!matched) {
    const err = new Error(
      'Supported links: Amazon India (amazon.in), Flipkart (flipkart.com), Meesho (meesho.com), and Myntra (myntra.com).'
    );
    err.statusCode = 400;
    throw err;
  }

  const segments = parsed.pathname.split('/').filter(Boolean);

  if (matched.store === 'amazon') {
    const dpIndex = segments.findIndex(
      (s) => s.toLowerCase() === 'dp' || s.toLowerCase() === 'product-reviews'
    );
    const asin =
      dpIndex >= 0 && segments[dpIndex + 1]
        ? segments[dpIndex + 1].toUpperCase()
        : null;

    const slug = dpIndex > 0 ? segments[dpIndex - 1] : '';
    const derivedName = slug ? titleCaseWords(slug) : asin ? `Amazon Product ${asin}` : 'Amazon Product';
    const cleanUrl = asin ? `https://www.amazon.in/dp/${asin}` : `${parsed.origin}${parsed.pathname}`;

    return {
      store: 'amazon',
      cleanUrl,
      externalListingId: asin,
      name: derivedName,
      model: asin || 'Standard',
      variant: 'Default',
    };
  }

  if (matched.store === 'flipkart') {
    const pid = parsed.searchParams.get('pid') || null;
    const pIndex = segments.findIndex(
      (s) => s.toLowerCase() === 'p' || s.toLowerCase() === 'product-reviews'
    );
    const itmId = pIndex >= 0 && segments[pIndex + 1] ? segments[pIndex + 1] : null;
    const slug = pIndex > 0 ? segments[pIndex - 1] : segments[0] || '';
    const derivedName = slug ? titleCaseWords(slug) : pid ? `Flipkart Product ${pid}` : 'Flipkart Product';

    const cleanParams = pid ? `?pid=${encodeURIComponent(pid)}` : '';
    const cleanUrl = `${parsed.origin}${parsed.pathname}${cleanParams}`;

    return {
      store: 'flipkart',
      cleanUrl,
      externalListingId: pid || itmId,
      name: derivedName,
      model: pid || itmId || 'Standard',
      variant: 'Default',
    };
  }

  if (matched.store === 'meesho') {
    const pIndex = segments.findIndex((s) => s.toLowerCase() === 'p');
    const code = pIndex >= 0 && segments[pIndex + 1] ? segments[pIndex + 1] : null;
    const slug = pIndex > 0 ? segments[pIndex - 1] : segments[0] || '';
    const derivedName = slug ? titleCaseWords(slug) : code ? `Meesho Product ${code}` : 'Meesho Product';
    const cleanUrl = `${parsed.origin}${parsed.pathname}`;

    return {
      store: 'meesho',
      cleanUrl,
      externalListingId: code,
      name: derivedName,
      model: code ? code.toUpperCase() : 'Standard',
      variant: 'Default',
    };
  }

  // Myntra: https://www.myntra.com/<cat>/<brand>/<slug>/<id>/buy or /reviews/<id>
  const numericIdx = segments.findIndex((s) => /^\d{5,}$/.test(s));
  const styleId = numericIdx >= 0 ? segments[numericIdx] : null;
  const slug =
    numericIdx > 0 && segments[numericIdx - 1].toLowerCase() !== 'reviews'
      ? segments[numericIdx - 1]
      : segments[0] || '';
  const derivedName = slug ? titleCaseWords(slug) : styleId ? `Myntra Product ${styleId}` : 'Myntra Product';
  const cleanUrl = `${parsed.origin}${parsed.pathname}`;

  return {
    store: 'myntra',
    cleanUrl,
    externalListingId: styleId,
    name: derivedName,
    model: styleId || 'Standard',
    variant: 'Default',
  };
}

module.exports = {
  parseProductUrl,
};
