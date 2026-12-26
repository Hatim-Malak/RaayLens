const { Product, Review } = require('../models/model.index');
const { toObjectId, toIdString } = require('../utils/objectId');
const { parseProductUrl } = require('../utils/urlParser');
const { buildProductAnalytics } = require('../utils/analyticsBuilder');
const { asyncHandler, createHttpError } = require('../middlewares/errorHandler');

/**
 * Build a shared MongoDB query filter for product analytics and review listing.
 */
function buildReviewFilter(productOid, productDoc, queryParams) {
  const filter = { productId: productOid };
  const { store, rating, from, to } = queryParams;

  if (store) {
    const normalizedStore = String(store).trim().toLowerCase();
    const matchingListingIds = (productDoc.listings || [])
      .filter((lst) => lst.store === normalizedStore)
      .map((lst) => lst._id);
    filter.listingId = { $in: matchingListingIds };
  }

  if (rating !== undefined && rating !== '') {
    const parsedRating = Number(rating);
    if (!Number.isFinite(parsedRating) || parsedRating < 1 || parsedRating > 5) {
      throw createHttpError(400, 'rating filter must be between 1 and 5');
    }
    filter.rating = parsedRating;
  }

  if (from || to) {
    filter.reviewDate = {};
    if (from) {
      const fromDate = new Date(`${String(from).trim()}T00:00:00.000Z`);
      if (Number.isNaN(fromDate.getTime())) {
        throw createHttpError(400, 'Invalid "from" date (expected YYYY-MM-DD)');
      }
      filter.reviewDate.$gte = fromDate;
    }
    if (to) {
      const toDate = new Date(`${String(to).trim()}T23:59:59.999Z`);
      if (Number.isNaN(toDate.getTime())) {
        throw createHttpError(400, 'Invalid "to" date (expected YYYY-MM-DD)');
      }
      filter.reviewDate.$lte = toDate;
    }
  }

  return filter;
}

function serializeProduct(productDoc, countsByListingId = new Map()) {
  return {
    productId: toIdString(productDoc._id),
    name: productDoc.name,
    model: productDoc.model,
    variant: productDoc.variant,
    createdAt: productDoc.createdAt,
    updatedAt: productDoc.updatedAt,
    listings: (productDoc.listings || []).map((lst) => {
      const lid = toIdString(lst._id);
      const coverage = countsByListingId.get(lid) || {
        savedCount: 0,
        analyzedCount: 0,
        pendingCount: 0,
        flaggedCount: 0,
      };
      return {
        listingId: lid,
        store: lst.store,
        url: lst.url,
        externalListingId: lst.externalListingId,
        accessStatus: lst.accessStatus,
        lastCollectedAt: lst.lastCollectedAt,
        lastSampleSize: lst.lastSampleSize,
        hasMoreReviews: Boolean(lst.hasMoreReviews),
        nextPageUrl: lst.nextPageUrl || null,
        coverage,
      };
    }),
  };
}

/**
 * POST /api/products
 * Create a product or attach a listing from just a product URL (or explicit fields).
 */
const createProduct = asyncHandler(async (req, res) => {
  const { name, model, variant, store, url, externalListingId } = req.body || {};

  if (!url || !String(url).trim()) {
    throw createHttpError(400, 'Product url is required');
  }

  const detected = parseProductUrl(String(url));
  const cleanName = name && String(name).trim() ? String(name).trim() : detected.name;
  const cleanModel = model && String(model).trim() ? String(model).trim() : detected.model;
  const cleanVariant = variant && String(variant).trim() ? String(variant).trim() : detected.variant;
  const cleanStore = store && String(store).trim() ? String(store).trim().toLowerCase() : detected.store;
  const cleanUrl = detected.cleanUrl;
  const cleanExtListingId =
    externalListingId && String(externalListingId).trim()
      ? String(externalListingId).trim()
      : detected.externalListingId;

  let product = await Product.findOne({
    name: cleanName,
    model: cleanModel,
    variant: cleanVariant,
  });

  if (!product && cleanExtListingId) {
    product = await Product.findOne({
      'listings.store': cleanStore,
      'listings.externalListingId': cleanExtListingId,
    });
  }

  if (product) {
    const duplicate = product.listings.find(
      (lst) =>
        lst.store === cleanStore &&
        (lst.url === cleanUrl ||
          (cleanExtListingId && lst.externalListingId === cleanExtListingId))
    );
    if (duplicate) {
      return res.status(200).json({
        created: false,
        listingId: toIdString(duplicate._id),
        product: serializeProduct(product),
      });
    }

    product.listings.push({
      store: cleanStore,
      url: cleanUrl,
      externalListingId: cleanExtListingId,
    });
    await product.save();
  } else {
    product = await Product.create({
      name: cleanName,
      model: cleanModel,
      variant: cleanVariant,
      listings: [
        {
          store: cleanStore,
          url: cleanUrl,
          externalListingId: cleanExtListingId,
        },
      ],
    });
  }

  const addedListing = product.listings[product.listings.length - 1];
  return res.status(201).json({
    created: true,
    listingId: toIdString(addedListing._id),
    product: serializeProduct(product),
  });
});

/**
 * GET /api/products
 * Return saved products with per-listing coverage counts.
 */
const listProducts = asyncHandler(async (_req, res) => {
  const [products, statusAgg] = await Promise.all([
    Product.find().sort({ createdAt: -1 }).lean(),
    Review.aggregate([
      {
        $group: {
          _id: { listingId: '$listingId', status: '$analysisStatus' },
          count: { $sum: 1 },
        },
      },
    ]),
  ]);

  const countsByListingId = new Map();
  for (const row of statusAgg) {
    const lid = toIdString(row._id.listingId);
    if (!countsByListingId.has(lid)) {
      countsByListingId.set(lid, {
        savedCount: 0,
        analyzedCount: 0,
        pendingCount: 0,
        flaggedCount: 0,
      });
    }
    const entry = countsByListingId.get(lid);
    entry.savedCount += row.count;
    if (row._id.status === 'completed') entry.analyzedCount += row.count;
    else if (row._id.status === 'pending') entry.pendingCount += row.count;
    else if (row._id.status === 'flagged') entry.flaggedCount += row.count;
  }

  return res.json({
    products: products.map((p) => serializeProduct(p, countsByListingId)),
  });
});

/**
 * GET /api/products/:id/analytics
 * Compute filtered metrics directly from saved MongoDB review records.
 */
const getProductAnalytics = asyncHandler(async (req, res) => {
  const productOid = toObjectId(req.params.id, 'productId');
  const product = await Product.findById(productOid).lean();
  if (!product) {
    throw createHttpError(404, 'Product not found');
  }

  const filter = buildReviewFilter(productOid, product, req.query);
  const reviews = await Review.find(filter).lean();

  return res.json(buildProductAnalytics(product, reviews));
});

/**
 * GET /api/products/:id/reviews
 * Return filtered reviews with pagination and AI evidence.
 */
const getProductReviews = asyncHandler(async (req, res) => {
  const productOid = toObjectId(req.params.id, 'productId');
  const product = await Product.findById(productOid).lean();
  if (!product) {
    throw createHttpError(404, 'Product not found');
  }

  const filter = buildReviewFilter(productOid, product, req.query);
  if (req.query.feature) {
    filter['labels.features.name'] = String(req.query.feature).trim();
  }
  if (req.query.sentiment) {
    filter['labels.overallSentiment'] = String(req.query.sentiment).trim();
  }

  const page = Math.max(1, Number.parseInt(String(req.query.page || '1'), 10) || 1);
  const limit = Math.min(50, Math.max(1, Number.parseInt(String(req.query.limit || '50'), 10) || 50));
  const skip = (page - 1) * limit;

  const [total, docs] = await Promise.all([
    Review.countDocuments(filter),
    Review.find(filter)
      .sort({ reviewDate: -1, createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
  ]);

  const listingStoreMap = new Map(
    (product.listings || []).map((lst) => [toIdString(lst._id), lst.store])
  );

  return res.json({
    productId: toIdString(product._id),
    page,
    limit,
    total,
    reviews: docs.map((r) => ({
      reviewId: toIdString(r._id),
      listingId: toIdString(r.listingId),
      store: listingStoreMap.get(toIdString(r.listingId)) || null,
      externalReviewId: r.externalReviewId,
      text: r.text,
      rating: r.rating,
      reviewDate: r.reviewDate,
      analysisStatus: r.analysisStatus,
      uncertainMatch: r.uncertainMatch,
      labels: r.labels,
      modelVersion: r.modelVersion,
    })),
  });
});

module.exports = {
  createProduct,
  listProducts,
  getProductAnalytics,
  getProductReviews,
};
