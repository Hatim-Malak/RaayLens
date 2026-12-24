const mongoose = require('mongoose');

const { Schema } = mongoose;

const FeatureLabelSchema = new Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    sentiment: {
      type: String,
      enum: ['positive', 'negative', 'neutral', 'mixed'],
      required: true,
    },
    excerpt: {
      type: String,
      default: '',
    },
  },
  { _id: false }
);

const ReviewLabelsSchema = new Schema(
  {
    overallSentiment: {
      type: String,
      enum: ['positive', 'negative', 'neutral', 'mixed'],
      required: true,
    },
    features: {
      type: [FeatureLabelSchema],
      default: [],
    },
    featureRequests: {
      type: [String],
      default: [],
    },
  },
  { _id: false }
);

const ReviewSchema = new Schema(
  {
    listingId: {
      type: Schema.Types.ObjectId,
      required: true,
      index: true,
    },
    productId: {
      type: Schema.Types.ObjectId,
      default: null,
      index: true,
    },
    externalReviewId: {
      type: String,
      trim: true,
      default: null,
    },
    text: {
      type: String,
      required: true,
      trim: true,
    },
    rating: {
      type: Number,
      min: 1,
      max: 5,
      default: null,
    },
    reviewDate: {
      type: Date,
      default: null,
    },
    contentHash: {
      type: String,
      required: true,
      trim: true,
    },
    source: {
      type: String,
      enum: ['csv', 'scraper'],
      default: 'csv',
    },
    isTestData: {
      type: Boolean,
      default: false,
    },
    uncertainMatch: {
      type: Boolean,
      default: false,
    },
    uncertaintyReason: {
      type: String,
      default: null,
    },
    analysisStatus: {
      type: String,
      enum: ['pending', 'completed', 'failed', 'flagged'],
      default: 'pending',
    },
    labels: {
      type: ReviewLabelsSchema,
      default: null,
    },
    modelVersion: {
      type: String,
      default: null,
    },
  },
  {
    collection: 'reviews',
    timestamps: true,
  }
);

// Enforce uniqueness only when a stable string externalReviewId is present,
// so multiple reviews lacking a stable ID can coexist without collapsing distinct buyers.
ReviewSchema.index(
  { listingId: 1, externalReviewId: 1 },
  {
    unique: true,
    partialFilterExpression: { externalReviewId: { $type: 'string' } },
    name: 'uniq_listing_external_review_id',
  }
);

ReviewSchema.index({ listingId: 1, analysisStatus: 1 }, { name: 'idx_listing_analysis_status' });
ReviewSchema.index({ listingId: 1, contentHash: 1 }, { name: 'idx_listing_content_hash' });

module.exports = mongoose.model('Review', ReviewSchema);
