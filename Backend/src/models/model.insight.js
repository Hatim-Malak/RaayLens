const mongoose = require('mongoose');

const { Schema } = mongoose;

const FeatureCountSchema = new Schema(
  {
    feature: { type: String, required: true, trim: true },
    complaintCount: { type: Number, default: 0, min: 0 },
    praiseCount: { type: Number, default: 0, min: 0 },
    neutralCount: { type: Number, default: 0, min: 0 },
    supportingReviewIds: {
      type: [Schema.Types.ObjectId],
      default: [],
    },
  },
  { _id: false }
);

const SummaryMetricsSchema = new Schema(
  {
    totalSaved: { type: Number, default: 0, min: 0 },
    totalAnalyzed: { type: Number, default: 0, min: 0 },
    averageRating: { type: Number, default: null },
    ratingCount: { type: Number, default: 0, min: 0 },
  },
  { _id: false }
);

const InsightSchema = new Schema(
  {
    productId: {
      type: Schema.Types.ObjectId,
      required: true,
      index: true,
    },
    listingId: {
      type: Schema.Types.ObjectId,
      default: null,
    },
    jobId: {
      type: Schema.Types.ObjectId,
      required: true,
      index: true,
    },
    analyzedReviewIds: {
      type: [Schema.Types.ObjectId],
      default: [],
    },
    featureCounts: {
      type: [FeatureCountSchema],
      default: [],
    },
    supportingIds: {
      type: [Schema.Types.ObjectId],
      default: [],
    },
    summaryMetrics: {
      type: SummaryMetricsSchema,
      default: () => ({}),
    },
    completedAt: {
      type: Date,
      required: true,
    },
  },
  {
    collection: 'insights',
    timestamps: true,
  }
);

InsightSchema.index({ productId: 1, completedAt: -1 }, { name: 'idx_insight_product_completed' });

module.exports = mongoose.model('Insight', InsightSchema);
