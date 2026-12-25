const express = require('express');
const {
  createProduct,
  listProducts,
  getProductAnalytics,
  getProductReviews,
} = require('../controllers/product.controller');

const router = express.Router();

router.post('/', createProduct);
router.get('/', listProducts);
router.get('/:id/analytics', getProductAnalytics);
router.get('/:id/reviews', getProductReviews);

module.exports = router;
