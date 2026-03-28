const express = require('express');
const router = express.Router();
const { mockPaymentSuccess } = require('../controllers/paymentController');
const { requireAuth } = require('@clerk/express');

router.post('/mock-success', requireAuth(), mockPaymentSuccess);

module.exports = router;