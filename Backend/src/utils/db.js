const mongoose = require('mongoose');

/**
 * Connect Mongoose to the shared RaayLens MongoDB database.
 * Keeps collection names and BSON types aligned with AI_layer (PyMongo).
 * @param {string} [mongoUri]
 * @returns {Promise<typeof mongoose>}
 */
async function connectDB(mongoUri = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/raaylens') {
  if (mongoose.connection.readyState === 1) {
    return mongoose;
  }
  await mongoose.connect(mongoUri);
  return mongoose;
}

/**
 * Disconnect Mongoose cleanly.
 * @returns {Promise<void>}
 */
async function disconnectDB() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
}

module.exports = {
  connectDB,
  disconnectDB,
};
