const express = require('express');
const http = require('http');
const dotenv = require('dotenv');
dotenv.config();
const cors = require('cors');
const { clerkMiddleware } = require('@clerk/express');
const { createFinnhubWsRelay } = require('./services/finnhubWsRelay');
const { startCronJobs } = require('./services/cronJobs');

// Import Routes
const userRoutes = require('./routes/userRoutes');
const tradeRoutes = require('./routes/tradeRoutes');
const stockRoutes = require('./routes/stockRoutes');
const aiRoutes = require('./routes/aiRoutes');
const walletRoutes = require('./routes/walletRoutes');
const clerkWebhookRoutes = require('./routes/clerkWebhookRoutes');

const requiredClerkEnv = ['CLERK_SECRET_KEY', 'CLERK_PUBLISHABLE_KEY'];
const missingClerkEnv = requiredClerkEnv.filter((key) => !process.env[key]);
if (missingClerkEnv.length > 0) {
	throw new Error(`Missing Clerk environment variables: ${missingClerkEnv.join(', ')}`);
}

const app = express();
const server = http.createServer(app);

const isProduction = process.env.NODE_ENV === 'production';
const corsOriginRaw = process.env.CORS_ORIGINS || process.env.CORS_ORIGIN || '';
const corsAllowlist = corsOriginRaw
	.split(',')
	.map((origin) => origin.trim())
	.filter(Boolean);

if (isProduction && corsAllowlist.length === 0) {
	console.warn('CORS warning: NODE_ENV=production but CORS_ORIGINS/CORS_ORIGIN is not configured');
}

const corsOptions = {
	credentials: true,
	origin: (origin, callback) => {
		// Allow server-to-server, health checks, and curl requests without Origin.
		if (!origin) {
			return callback(null, true);
		}

		// In local/dev, allow all when no allowlist is configured.
		if (!isProduction && corsAllowlist.length === 0) {
			return callback(null, true);
		}

		if (corsAllowlist.includes(origin)) {
			return callback(null, true);
		}

		return callback(new Error(`CORS blocked for origin: ${origin}`));
	},
};

app.use(cors(corsOptions));
app.disable('x-powered-by');

const healthHandler = (_req, res) => {
	res.status(200).json({
		status: 'ok',
		service: 'tradex-backend',
		timestamp: new Date().toISOString(),
	});
};

app.get('/health', healthHandler);
app.get('/api/health', healthHandler);

// Clerk webhooks require the raw request body for signature verification.
app.use('/api/webhooks/clerk', express.raw({ type: 'application/json' }), clerkWebhookRoutes);

app.use(
	clerkMiddleware({
		secretKey: process.env.CLERK_SECRET_KEY,
		publishableKey: process.env.CLERK_PUBLISHABLE_KEY,
	})
);
app.use(express.json());

// Register Routes
app.use('/api/users', userRoutes);
app.use('/api/trade', tradeRoutes);
app.use('/api/stocks', stockRoutes);
app.use('/api/ai', aiRoutes);
app.use('/api/wallet', walletRoutes);

// Normalize API errors to JSON so frontend gets useful messages.
app.use((err, _req, res, _next) => {
	console.error(err);
	const statusCode = res.statusCode && res.statusCode !== 200 ? res.statusCode : 500;
	res.status(statusCode).json({ message: err.message || 'Internal Server Error' });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
	console.log(`Server running on port ${PORT}`);
	createFinnhubWsRelay({ server, path: '/ws' });
	startCronJobs();
});
