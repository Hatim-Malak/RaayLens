const mongoose = require('mongoose');

const { Schema } = mongoose;

const JobProgressSchema = new Schema(
  {
    savedCount: { type: Number, default: 0, min: 0 },
    analyzedCount: { type: Number, default: 0, min: 0 },
    pendingCount: { type: Number, default: 0, min: 0 },
    flaggedCount: { type: Number, default: 0, min: 0 },
    totalTarget: { type: Number, default: 0, min: 0 },
    pagesVisited: { type: Number, default: 0, min: 0 },
    maxPages: { type: Number, default: 0, min: 0 },
    scrapedCount: { type: Number, default: 0, min: 0 },
    percentComplete: { type: Number, default: 0, min: 0, max: 100 },
    estimatedRemainingSeconds: { type: Number, default: null },
  },
  { _id: false }
);

const JobSchema = new Schema(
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
    stage: {
      type: String,
      enum: [
        'queued',
        'collecting',
        'analyzing',
        'aggregating',
        'completed',
        'partial',
        'restricted',
        'paused',
        'interrupted',
        'failed',
      ],
      default: 'queued',
    },
    status: {
      type: String,
      enum: ['active', 'completed', 'partial', 'restricted', 'paused', 'interrupted', 'failed'],
      default: 'active',
    },
    progress: {
      type: JobProgressSchema,
      default: () => ({}),
    },
    completedBatchIds: {
      type: [String],
      default: [],
    },
    mode: {
      type: String,
      enum: ['next', 'from_start'],
      default: 'next',
    },
    batchLimit: {
      type: Number,
      default: 50,
      min: 1,
    },
    startedAt: {
      type: Date,
      default: null,
    },
    completedAt: {
      type: Date,
      default: null,
    },
    retryAfter: {
      type: Date,
      default: null,
    },
    failureReason: {
      type: String,
      default: null,
    },
  },
  {
    collection: 'jobs',
    timestamps: true,
  }
);

JobSchema.index({ listingId: 1, status: 1 }, { name: 'idx_job_listing_status' });

module.exports = mongoose.model('Job', JobSchema);
