require('dotenv').config();
const { GoogleGenerativeAI } = require('@google/generative-ai');

const API_KEY = process.env.GEMINI_API_KEY;
const MODEL = process.env.GEMINI_MODEL || 'gemini-flash-latest';
const genAI = new GoogleGenerativeAI(API_KEY);

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const shouldRetry = (error) => {
  const msg = String(error?.message || '').toLowerCase();
  return (
    msg.includes('503') ||
    msg.includes('service unavailable') ||
    msg.includes('high demand') ||
    msg.includes('429')
  );
};

async function run() {
  try {
    console.log(`Testing model: ${MODEL} ...`);
    const model = genAI.getGenerativeModel({ model: MODEL });

    let lastError = null;
    for (let attempt = 1; attempt <= 3; attempt += 1) {
      try {
        const result = await model.generateContent('Reply with one word: Success');
        const response = await result.response;
        const text = response.text();
        console.log('SUCCESS. Response:', text);
        return;
      } catch (error) {
        lastError = error;
        if (attempt >= 3 || !shouldRetry(error)) {
          break;
        }
        await sleep(800 * (2 ** (attempt - 1)));
      }
    }

    throw lastError;
  } catch (error) {
    console.error('Error:', error?.message || error);
  }
}

run();
