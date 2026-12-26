const test = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');

const { buildProductAnalytics } = require('../src/utils/analyticsBuilder');

test('buildProductAnalytics handles empty review list safely', () => {
  const productId = new mongoose.Types.ObjectId();
  const listingId = new mongoose.Types.ObjectId();
  const product = {
    _id: productId,
    name: 'Test Buds',
    model: 'TB-1',
    variant: 'Black',
    listings: [{ _id: listingId, store: 'amazon', accessStatus: 'pending' }],
  };

  const result = buildProductAnalytics(product, []);
  assert.equal(result.coverage.totalSaved, 0);
  assert.equal(result.coverage.totalAnalyzed, 0);
  assert.equal(result.sampleRating.average, null);
  assert.equal(result.sampleRating.criticalSharePct, null);
  assert.equal(result.executiveSummary.sampleConfidence, 'early');
  assert.equal(result.executiveSummary.topIssue, null);
  assert.deepEqual(result.timeline, []);
  assert.deepEqual(result.featureRequests, []);
  assert.equal(result.storeBreakdown.length, 1);
});

test('buildProductAnalytics computes rating distribution, praise vs complaint, timeline, requests, and store breakdown', () => {
  const productId = new mongoose.Types.ObjectId();
  const amazonId = new mongoose.Types.ObjectId();
  const flipkartId = new mongoose.Types.ObjectId();

  const product = {
    _id: productId,
    name: 'boAt Rockerz',
    model: 'R-435',
    variant: 'Black',
    listings: [
      { _id: amazonId, store: 'amazon', accessStatus: 'accessible' },
      { _id: flipkartId, store: 'flipkart', accessStatus: 'accessible' },
    ],
  };

  const reviews = [
    {
      _id: new mongoose.Types.ObjectId(),
      listingId: amazonId,
      rating: 5,
      reviewDate: new Date('2026-12-01T00:00:00Z'),
      analysisStatus: 'completed',
      labels: {
        overallSentiment: 'positive',
        features: [{ name: 'battery life', sentiment: 'positive', excerpt: '100 hours playback' }],
        featureRequests: ['Type-C fast charging'],
      },
    },
    {
      _id: new mongoose.Types.ObjectId(),
      listingId: amazonId,
      rating: 2,
      reviewDate: new Date('2026-12-01T00:00:00Z'),
      analysisStatus: 'completed',
      labels: {
        overallSentiment: 'mixed',
        features: [
          { name: 'battery life', sentiment: 'positive', excerpt: 'good backup' },
          { name: 'sound', sentiment: 'negative', excerpt: 'tinny audio' },
        ],
        featureRequests: ['type-c fast charging'],
      },
    },
    {
      _id: new mongoose.Types.ObjectId(),
      listingId: flipkartId,
      rating: 1,
      reviewDate: new Date('2026-12-03T00:00:00Z'),
      analysisStatus: 'completed',
      labels: {
        overallSentiment: 'negative',
        features: [{ name: 'sound', sentiment: 'negative', excerpt: 'very low volume' }],
        featureRequests: ['Carry pouch'],
      },
    },
  ];

  const result = buildProductAnalytics(product, reviews);

  assert.equal(result.coverage.totalSaved, 3);
  assert.equal(result.coverage.totalAnalyzed, 3);
  assert.equal(result.sampleRating.average, 2.67);
  assert.equal(result.sampleRating.criticalSharePct, 66.7);
  assert.equal(result.sampleRating.promoterSharePct, 33.3);
  assert.equal(result.ratingDistribution[5], 1);
  assert.equal(result.ratingDistribution[2], 1);
  assert.equal(result.ratingDistribution[1], 1);

  assert.equal(result.executiveSummary.sampleConfidence, 'early');
  assert.equal(result.executiveSummary.topIssue.feature, 'sound');
  assert.equal(result.executiveSummary.topIssue.complaintCount, 2);
  assert.equal(result.executiveSummary.topStrength.feature, 'battery life');
  assert.equal(result.executiveSummary.topStrength.praiseCount, 2);

  const sound = result.features.find((f) => f.feature === 'sound');
  assert.equal(sound.complaintCount, 2);
  assert.equal(sound.praiseCount, 0);
  assert.equal(sound.netScore, -2);
  assert.deepEqual(sound.sampleReasons, ['tinny audio', 'very low volume']);

  assert.equal(result.timeline.length, 2);
  assert.equal(result.timeline[0].date, '2026-12-01');
  assert.equal(result.timeline[0].count, 2);
  assert.equal(result.timeline[0].averageRating, 3.5);

  assert.equal(result.featureRequests.length, 2);
  assert.equal(result.featureRequests[0].count, 2);

  assert.equal(result.storeBreakdown.length, 2);
  assert.equal(result.storeBreakdown[0].store, 'amazon');
  assert.equal(result.storeBreakdown[0].averageRating, 3.5);
  assert.equal(result.storeBreakdown[1].store, 'flipkart');
  assert.equal(result.storeBreakdown[1].topComplaint, 'sound');
  assert.equal(result.storeBreakdown[1].negativeSharePct, 100);
});
