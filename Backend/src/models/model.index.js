const Product = require('./model.product');
const Review = require('./model.review');
const Job = require('./model.job');
const Insight = require('./model.insight');

/**
 * Ensure all MongoDB indexes defined on RaayLens models are synced.
 * @returns {Promise<void>}
 */
async function ensureIndexes() {
  await Promise.all([
    Product.syncIndexes(),
    Review.syncIndexes(),
    Job.syncIndexes(),
    Insight.syncIndexes(),
  ]);
}

module.exports = {
  Product,
  Review,
  Job,
  Insight,
  ensureIndexes,
};
