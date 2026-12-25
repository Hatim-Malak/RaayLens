const express = require('express');
const healthRoutes = require('./health.routes');
const productRoutes = require('./product.routes');
const listingRoutes = require('./listing.routes');
const jobRoutes = require('./job.routes');

const router = express.Router();

router.use('/health', healthRoutes);
router.use('/products', productRoutes);
router.use('/listings', listingRoutes);
router.use('/jobs', jobRoutes);

module.exports = router;
