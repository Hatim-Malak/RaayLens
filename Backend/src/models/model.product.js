const mongoose = require('mongoose');

const { Schema } = mongoose;

const ListingSchema = new Schema(
  {
    store: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
    },
    url: {
      type: String,
      trim: true,
      default: null,
    },
    externalListingId: {
      type: String,
      trim: true,
      default: null,
    },
    accessStatus: {
      type: String,
      enum: ['pending', 'accessible', 'restricted', 'no_reviews', 'partial', 'error', 'test_data'],
      default: 'pending',
    },
    lastCollectedAt: {
      type: Date,
      default: null,
    },
    lastSampleSize: {
      type: Number,
      default: 0,
      min: 0,
    },
    nextPageUrl: {
      type: String,
      default: null,
    },
    hasMoreReviews: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  }
);

const ProductSchema = new Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    model: {
      type: String,
      required: true,
      trim: true,
    },
    variant: {
      type: String,
      required: true,
      trim: true,
    },
    listings: {
      type: [ListingSchema],
      default: [],
    },
  },
  {
    collection: 'products',
    timestamps: true,
  }
);

ProductSchema.index({ 'listings._id': 1 }, { name: 'idx_product_listing_id' });
ProductSchema.index({ name: 1, model: 1, variant: 1 }, { name: 'idx_product_identity' });

module.exports = mongoose.model('Product', ProductSchema);
