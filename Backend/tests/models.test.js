const test = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');

const { Product, Review, Job, Insight } = require('../src/models/model.index');
const { isValidObjectId, toObjectId, toIdString } = require('../src/utils/objectId');

test('collection names match shared PyMongo schema', () => {
  assert.equal(Product.collection.name, 'products');
  assert.equal(Review.collection.name, 'reviews');
  assert.equal(Job.collection.name, 'jobs');
  assert.equal(Insight.collection.name, 'insights');
});

test('Review schema defines partial unique index on (listingId, externalReviewId)', () => {
  const indexes = Review.schema.indexes();
  const uniqueIdx = indexes.find(
    ([fields, opts]) =>
      fields.listingId === 1 &&
      fields.externalReviewId === 1 &&
      opts &&
      opts.unique === true
  );
  assert.ok(uniqueIdx, 'Expected unique index on (listingId, externalReviewId)');
  assert.deepEqual(uniqueIdx[1].partialFilterExpression, {
    externalReviewId: { $type: 'string' },
  });
});

test('Product embeds listings with ObjectId and expected defaults', () => {
  const product = new Product({
    name: 'Test Earbuds',
    model: 'RL-100',
    variant: 'Black',
    listings: [{ store: 'Amazon', url: 'https://www.amazon.in/dp/B000TEST' }],
  });
  assert.equal(product.listings.length, 1);
  assert.ok(product.listings[0]._id instanceof mongoose.Types.ObjectId);
  assert.equal(product.listings[0].store, 'amazon');
  assert.equal(product.listings[0].accessStatus, 'pending');
});

test('Review validation accepts Hindi/Hinglish text and null rating', () => {
  const listingId = new mongoose.Types.ObjectId();
  const review = new Review({
    listingId,
    externalReviewId: 'R03',
    text: 'आवाज़ बहुत अच्छी है।',
    rating: null,
    contentHash: 'abc123',
  });
  const err = review.validateSync();
  assert.equal(err, undefined);
  assert.equal(review.rating, null);
  assert.equal(review.analysisStatus, 'pending');
});

test('Review validation rejects out-of-range ratings', () => {
  const listingId = new mongoose.Types.ObjectId();
  const review = new Review({
    listingId,
    externalReviewId: 'R99',
    text: 'Valid text',
    rating: 6,
    contentHash: 'abc123',
  });
  const err = review.validateSync();
  assert.ok(err);
  assert.ok(err.errors.rating);
});

test('objectId helpers convert strings to ObjectId and reject invalid strings', () => {
  const oid = new mongoose.Types.ObjectId();
  const hex = toIdString(oid);
  assert.equal(isValidObjectId(hex), true);
  assert.equal(isValidObjectId('not-an-object-id'), false);
  assert.deepEqual(toObjectId(hex, 'listingId'), oid);
  assert.throws(() => toObjectId('bad-id', 'listingId'), { statusCode: 400 });
});
