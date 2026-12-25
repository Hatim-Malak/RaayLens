const express = require('express');
const { refreshListing } = require('../controllers/job.controller');

const router = express.Router();

router.post('/:id/refresh', refreshListing);

module.exports = router;
