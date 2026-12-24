const Product = require('./Product');
const Review = require('./Review');
const Job = require('./Job');
const Insight = require('./Insight');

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
