const express = require('express');
const { depositFunds, withdrawFunds } = require('../controllers/walletController');
const { requireAuth } = require('@clerk/express');
const { validateBody } = require('../middleware/validateRequest');
const { depositSchema, withdrawSchema } = require('../validation/schemas');

const router = express.Router();

router.post('/deposit', requireAuth(), validateBody(depositSchema), depositFunds);
router.post('/withdraw', requireAuth(), validateBody(withdrawSchema), withdrawFunds);

module.exports = router;
