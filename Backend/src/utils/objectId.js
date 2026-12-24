const mongoose = require('mongoose');

/**
 * Validate whether a value can be represented as a MongoDB ObjectId.
 * @param {string|mongoose.Types.ObjectId|null|undefined} value
 * @returns {boolean}
 */
function isValidObjectId(value) {
  if (!value) return false;
  if (value instanceof mongoose.Types.ObjectId) return true;
  if (typeof value !== 'string') return false;
  return mongoose.Types.ObjectId.isValid(value) && String(new mongoose.Types.ObjectId(value)) === value;
}

/**
 * Convert an HTTP string ID (or existing ObjectId) into a BSON ObjectId.
 * Throws an Error with statusCode=400 when invalid.
 * @param {string|mongoose.Types.ObjectId} value
 * @param {string} [fieldName='id']
 * @returns {mongoose.Types.ObjectId}
 */
function toObjectId(value, fieldName = 'id') {
  if (value instanceof mongoose.Types.ObjectId) {
    return value;
  }
  if (!isValidObjectId(value)) {
    const err = new Error(`Invalid ObjectId for ${fieldName}: ${String(value)}`);
    err.statusCode = 400;
    throw err;
  }
  return new mongoose.Types.ObjectId(value);
}

/**
 * Convert an ObjectId or document _id to its string representation.
 * @param {string|mongoose.Types.ObjectId|null|undefined} value
 * @returns {string|null}
 */
function toIdString(value) {
  if (value === null || value === undefined) return null;
  return String(value);
}

module.exports = {
  isValidObjectId,
  toObjectId,
  toIdString,
};
