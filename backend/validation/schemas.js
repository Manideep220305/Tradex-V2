
const { z } = require('zod');

const buySellSchema = z.object({
  stockSymbol: z.string().min(1, 'Stock symbol is required'),
  quantity: z.number().int().positive('Quantity must be a positive integer'),
});

const watchlistSchema = z.object({
  symbol: z.string().min(1, 'Symbol is required'),
  name: z.string().min(1, 'Name is required'),
});

const depositSchema = z.object({
  amount: z.number().positive('Amount must be positive').max(10000, 'Maximum deposit is 10000'),
});

const withdrawSchema = z.object({
  amount: z.number().positive('Amount must be positive'),
});

module.exports = {
  buySellSchema,
  watchlistSchema,
  depositSchema,
  withdrawSchema,
};
