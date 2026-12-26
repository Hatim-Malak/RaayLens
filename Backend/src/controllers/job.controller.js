const axios = require('axios');
const { Product, Job, Review } = require('../models/model.index');
const { toObjectId, toIdString } = require('../utils/objectId');
const { asyncHandler, createHttpError } = require('../middlewares/errorHandler');

/**
 * POST /api/listings/:id/refresh
 * Create (or reuse) a collection + AI job and dispatch it to private FastAPI.
 */
const refreshListing = asyncHandler(async (req, res) => {
  const listingOid = toObjectId(req.params.id, 'listingId');

  const product = await Product.findOne({ 'listings._id': listingOid }).lean();
  if (!product) {
    throw createHttpError(404, 'Listing not found');
  }

  const activeJob = await Job.findOne({ status: 'active' }).lean();
  if (activeJob) {
    if (toIdString(activeJob.listingId) === toIdString(listingOid)) {
      return res.status(202).json({
        reused: true,
        jobId: toIdString(activeJob._id),
        listingId: toIdString(activeJob.listingId),
        status: activeJob.status,
        stage: activeJob.stage,
        message: 'Reusing active job for this listing.',
      });
    }
    throw createHttpError(
      409,
      'Another job is currently active for a different listing. Wait for it to finish.'
    );
  }

  const requestedMode = req.body && req.body.mode === 'from_start' ? 'from_start' : 'next';

  const savedCount = await Review.countDocuments({ listingId: listingOid });
  const job = await Job.create({
    listingId: listingOid,
    productId: product._id,
    stage: 'queued',
    status: 'active',
    mode: requestedMode,
    batchLimit: 50,
    progress: {
      savedCount,
      analyzedCount: 0,
      pendingCount: savedCount,
      flaggedCount: 0,
      totalTarget: savedCount,
      pagesVisited: 0,
      maxPages: 0,
      scrapedCount: 0,
      percentComplete: 5,
      estimatedRemainingSeconds: null,
    },
    startedAt: new Date(),
  });

  const pythonUrl = process.env.PYTHON_SERVICE_URL || 'http://127.0.0.1:8000';
  try {
    await axios.post(
      `${pythonUrl}/internal/jobs/${toIdString(job._id)}/run`,
      {},
      { timeout: 5000 }
    );
  } catch (err) {
    const upstreamStatus = err && err.response ? err.response.status : null;
    const reason =
      (err && err.response && err.response.data && err.response.data.detail) ||
      'Failed to dispatch job to Python AI service';

    await Job.updateOne(
      { _id: job._id },
      {
        $set: {
          stage: 'failed',
          status: 'failed',
          failureReason: reason,
        },
      }
    );

    if (upstreamStatus === 409) {
      throw createHttpError(409, reason);
    }
    throw createHttpError(502, reason);
  }

  return res.status(202).json({
    reused: false,
    jobId: toIdString(job._id),
    listingId: toIdString(listingOid),
    productId: toIdString(product._id),
    status: job.status,
    stage: job.stage,
    message: 'Job accepted and dispatched to background worker.',
  });
});

/**
 * GET /api/jobs/:id
 * Return stage, saved/analyzed counts, completed batches, and any error or pause state.
 */
const getJobStatus = asyncHandler(async (req, res) => {
  const jobOid = toObjectId(req.params.id, 'jobId');
  const job = await Job.findById(jobOid).lean();
  if (!job) {
    throw createHttpError(404, 'Job not found');
  }

  return res.json({
    jobId: toIdString(job._id),
    listingId: toIdString(job.listingId),
    productId: toIdString(job.productId),
    stage: job.stage,
    status: job.status,
    progress: job.progress,
    completedBatchIds: job.completedBatchIds || [],
    retryAfter: job.retryAfter,
    failureReason: job.failureReason,
    startedAt: job.startedAt,
    completedAt: job.completedAt,
    createdAt: job.createdAt,
    updatedAt: job.updatedAt,
  });
});

module.exports = {
  refreshListing,
  getJobStatus,
};
