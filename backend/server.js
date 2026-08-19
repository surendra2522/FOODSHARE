import express from 'express';
import dotenv from 'dotenv';
import cors from 'cors';
import db from './config/db.js';
import { startRoutingService } from './services/routingService.js';

// Route files
import authRoutes from './routes/auth.js';
import donationRoutes from './routes/donations.js';
import adminRoutes from './routes/admin.js';
import notificationRoutes from './routes/notifications.js';
import aiRoutes from './routes/ai.js';
import freshnessRoutes from './routes/freshness.js';

// Load environment variables
dotenv.config();

const app = express();

// Enable CORS for frontend requests
app.use(cors({
  origin: '*',
  credentials: true
}));

// Body parser with 50mb limit for high-res camera payloads
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ limit: '50mb', extended: true }));

import fs from 'fs';
import path from 'path';

// Ensure uploads directory exists
const uploadsDir = path.join(process.cwd(), 'uploads');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

// Serve uploaded image assets statically
app.use('/uploads', express.static(uploadsDir));

// Image upload API endpoint fallback
app.post('/api/upload', (req, res) => {
  try {
    const { imageBase64, filename } = req.body;
    if (!imageBase64 || typeof imageBase64 !== 'string') {
      return res.status(400).json({ success: false, message: 'No image data provided' });
    }

    const base64Data = imageBase64.replace(/^data:image\/\w+;base64,/, '');
    const buffer = Buffer.from(base64Data, 'base64');
    const safeName = (filename || 'food_photo.jpg').replace(/[^a-zA-Z0-9._-]/g, '_');
    const uniqueFilename = `${Date.now()}_${safeName}`;
    const filePath = path.join(uploadsDir, uniqueFilename);

    fs.writeFileSync(filePath, buffer);

    const protocol = req.headers['x-forwarded-proto'] || req.protocol || 'http';
    const host = req.get('host') || 'localhost:5000';
    const downloadUrl = `${protocol}://${host}/uploads/${uniqueFilename}`;

    console.log('[BACKEND IMAGE UPLOAD SUCCESS]', { filename: uniqueFilename, downloadUrl, sizeKB: Math.round(buffer.length / 1024) });

    return res.json({
      success: true,
      data: { url: downloadUrl },
      url: downloadUrl
    });
  } catch (err) {
    console.error('[BACKEND UPLOAD ERROR]', err);
    return res.status(500).json({ success: false, message: err.message || 'Image upload failed' });
  }
});

// Mount routers
app.use('/api/auth', authRoutes);
app.use('/api/donations', donationRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/notifications', notificationRoutes);
app.use('/api/ai', aiRoutes);
app.use('/api/freshness', freshnessRoutes);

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
    const apiKey = process.env.VISION_AI_API_KEY || process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY;
    const isKeyConfigured = !!(apiKey && apiKey !== 'VISION_AI_API_KEY_PLACEHOLDER' && apiKey.trim().length > 10);
    const geminiModel = process.env.GEMINI_MODEL || 'gemini-2.5-flash';

    console.log('\n==================================================');
    console.log(`[FOODSHARE API] Server running in ${process.env.NODE_ENV || 'development'} mode on port ${portToTry}`);
    console.log('[DATABASE ENGINE] Firebase Cloud Firestore Engine Active.');
    if (isKeyConfigured) {
      console.log(`[Gemini] API key configured: true`);
      console.log(`[Gemini] Model: ${geminiModel}`);
    } else {
      console.log(`[Gemini] API key is missing or invalid.`);
      console.log(`[Gemini] Model: ${geminiModel}`);
    }
    console.log(`[HEALTH CHECK] Telemetry active at http://localhost:${portToTry}`);
    console.log('==================================================\n');

    // Start Exclusive Best-NGO-First routing background scheduler
    startRoutingService(30000);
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
