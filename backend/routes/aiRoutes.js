const express = require('express');
const router = express.Router();
const { chatWithAI } = require('../controllers/aiController');
const { requireAuth } = require('@clerk/express');

router.post('/chat', requireAuth(), chatWithAI);

module.exports = router;