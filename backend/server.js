import express from 'express';
import dotenv from 'dotenv';
import cors from 'cors';
import db from './config/db.js';

// Route files
import authRoutes from './routes/auth.js';
import donationRoutes from './routes/donations.js';
import adminRoutes from './routes/admin.js';
import notificationRoutes from './routes/notifications.js';

// Load environment variables
dotenv.config();

const app = express();

// Enable CORS for frontend requests
app.use(cors({
  origin: '*',
  credentials: true
}));

// Body parser
app.use(express.json());

// Mount routers
app.use('/api/auth', authRoutes);
app.use('/api/donations', donationRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/notifications', notificationRoutes);

// Root route
app.get('/', (req, res) => {
  res.json({
    message: 'Welcome to the FoodShare AI Core Logistics Telemetry API',
    status: 'online',
    database: 'Firebase Cloud Firestore',
    version: '1.0.0'
  });
});

// Global Error Handler
app.use((err, req, res, next) => {
  console.error('[UNHANDLED ERROR]', err.stack);
  res.status(500).json({
    message: err.message || 'Internal Server Error',
    success: false
  });
});

// Function to start server on given port or try next if port is occupied
const startServer = (portToTry) => {
  const server = app.listen(portToTry, () => {
    console.log('\n==================================================');
    console.log(`[FOODSHARE API] Server running in ${process.env.NODE_ENV || 'development'} mode on port ${portToTry}`);
    console.log('[DATABASE ENGINE] Firebase Cloud Firestore Engine Active.');
    console.log(`[HEALTH CHECK] Telemetry active at http://localhost:${portToTry}`);
    console.log('==================================================\n');
  });

  server.on('error', (err) => {
    if (err.code === 'EADDRINUSE') {
      console.warn(`[PORT CONFLICT] Port ${portToTry} is already in use. Retrying on port ${portToTry + 1}...`);
      startServer(portToTry + 1);
    } else {
      console.error('[SERVER ERROR]', err);
    }
  });
};

const INITIAL_PORT = parseInt(process.env.PORT, 10) || 5000;
startServer(INITIAL_PORT);
