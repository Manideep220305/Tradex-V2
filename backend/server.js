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
const stockRoutes = require('./routes/stockRoutes'); // <--- MAKE SURE THIS IS HERE
const aiRoutes = require('./routes/aiRoutes'); // <--- Import this
const paymentRoutes = require('./routes/paymentRoutes');
const walletRoutes = require('./routes/walletRoutes');
const clerkWebhookRoutes = require('./routes/clerkWebhookRoutes');

const requiredClerkEnv = ['CLERK_SECRET_KEY', 'CLERK_PUBLISHABLE_KEY'];
const missingClerkEnv = requiredClerkEnv.filter((key) => !process.env[key]);
if (missingClerkEnv.length > 0) {
	throw new Error(`Missing Clerk environment variables: ${missingClerkEnv.join(', ')}`);
}

const app = express();
const server = http.createServer(app);

app.use(cors());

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
app.use('/api/stocks', stockRoutes); // <--- THIS IS THE MISSING LINK
app.use('/api/ai', aiRoutes); // <--- Add this line
app.use('/api/payment', paymentRoutes);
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
