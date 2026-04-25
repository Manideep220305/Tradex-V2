const { GoogleGenerativeAI } = require('@google/generative-ai');
const { getAuth } = require('@clerk/express');
const { pool } = require('../config/postgres');

const GEMINI_MODEL = process.env.GEMINI_MODEL || 'gemini-flash-latest';
const geminiApiKey = process.env.GEMINI_API_KEY || '';
const genAI = geminiApiKey ? new GoogleGenerativeAI(geminiApiKey) : null;
const model = genAI ? genAI.getGenerativeModel({ model: GEMINI_MODEL }) : null;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const isTransientGeminiError = (error) => {
  const msg = String(
    error?.response?.data?.error?.message ||
    error?.message ||
    ''
  ).toLowerCase();

  return (
    msg.includes('503') ||
    msg.includes('service unavailable') ||
    msg.includes('high demand') ||
    msg.includes('resource_exhausted') ||
    msg.includes('429')
  );
};

const generateWithRetry = async (prompt, maxAttempts = 3) => {
  let lastError = null;

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      const result = await model.generateContent(prompt);
      return result.response.text();
    } catch (error) {
      lastError = error;
      if (attempt >= maxAttempts || !isTransientGeminiError(error)) {
        break;
      }

      // Exponential backoff: 0.8s, 1.6s ...
      await sleep(800 * (2 ** (attempt - 1)));
    }
  }

  throw lastError;
};

const chatWithAI = async (req, res) => {
  const { message, portfolioContext } = req.body;
  let userId = null;

  try {
    if (!model) {
      return res.status(500).json({ reply: 'GEMINI_API_KEY is not configured on the backend.' });
    }

    try {
      userId = getAuth(req).userId;
    } catch {
      userId = null;
    }

    let walletInfo = '$0.00';

    if (userId) {
      const userResult = await pool.query(
        `SELECT wallet_balance
         FROM users
         WHERE clerk_user_id = $1
         LIMIT 1`,
        [userId]
      );

      if (userResult.rowCount > 0) {
        walletInfo = `$${Number(userResult.rows[0].wallet_balance).toFixed(2)}`;
      }
    }

    const contextData = portfolioContext || [];

    const prompt = `
      ROLE: You are a Wall Street Trading Analyst for TradeX.

      --- USER DATA ---
      Cash: ${walletInfo}
      Portfolio: ${JSON.stringify(contextData)}
      -----------------

      STRICT FORMATTING RULES (CRITICAL):
      1. **NO MARKDOWN TABLES:** Never use pipes (|) or grids.
      2. **NO HEADERS:** Do not use ### or ##.
      3. **USE BULLETS:** Use simple dots or numbers (1.) for lists.
      4. **SHORT & CLEAN:** Keep responses under 3-4 sentences unless asked for a detailed list.

      INSTRUCTIONS:
      1. **Specific Advice:** Suggest 3 specific stocks (e.g., "Buy **MSFT** for growth").
      2. **Diversify:** If they own Tech, suggest Finance or Healthcare.
      3. **Disclaimer:** Always end with: "Check real-time prices on the dashboard."

      USER QUERY: "${message}"
    `;

    const text = await generateWithRetry(prompt);

    return res.json({ reply: text });
  } catch (error) {
    const providerMessage = error?.response?.data?.error?.message || error?.message || 'Unknown provider error';
    console.error('AI ERROR:', providerMessage);
    return res.status(500).json({ reply: "I'm having trouble connecting. Please try again." });
  }
};

module.exports = { chatWithAI };
