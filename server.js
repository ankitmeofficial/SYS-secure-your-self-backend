import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import cron from 'node-cron';
import connectDB from './config/db.js';
import { runML } from './utils/runMLAnalyzer.js';
import { syncMLBlocks } from './utils/syncMLBlocks.js';
import healthRoutes from './routes/health.js';
import logsRoutes from './routes/logs.js';
import ipsRoutes from './routes/ips.js';
import analyticsRoutes from './routes/analytics.js';
import analyticsRoutesAuth from './routes/analyticsRoutes.js';
import testRoutes from './routes/test.js';
import authRoutes from './routes/auth.js';
import websiteRoutes from './routes/websiteRoutes.js';
import trackingRoutes from './routes/trackingRoutes.js';
import blockIPMiddleware from './middleware/blockIPMiddleware.js';
import detectDDOSMiddleware from './middleware/detectDDOSMiddleware.js';
import logRequestMiddleware from './middleware/logRequestMiddleware.js';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

// Basic middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Connect to MongoDB
connectDB();

// Security and logging middlewares (in correct order)
// NOTE: These middlewares are SKIPPED for /api/track route
// /api/track has its own tracking logic in trackingController

// 1. First check if IP is already blocked
app.use((req, res, next) => {
  // Skip middleware for /api/track (has its own logic)
  if (req.path === '/api/track' || req.path.startsWith('/api/track')) {
    return next();
  }
  return blockIPMiddleware(req, res, next);
});

// 2. Then detect DDoS attacks
app.use((req, res, next) => {
  // Skip middleware for /api/track (has its own logic)
  if (req.path === '/api/track' || req.path.startsWith('/api/track')) {
    return next();
  }
  return detectDDOSMiddleware(req, res, next);
});

// 3. Finally log the request
app.use((req, res, next) => {
  // Skip middleware for /api/track (has its own logic)
  if (req.path === '/api/track' || req.path.startsWith('/api/track')) {
    return next();
  }
  return logRequestMiddleware(req, res, next);
});

// Routes
// IMPORTANT: trackingRoutes must be registered BEFORE other /api routes
// to ensure /api/track is handled correctly
app.use('/api', trackingRoutes);
app.use('/api/health', healthRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/websites', websiteRoutes);
app.use('/api/logs', logsRoutes);
app.use('/api/ips', ipsRoutes);
// Authenticated analytics routes (per-website with ownership checks)
// NOTE: Must be registered BEFORE the old analytics routes to take precedence
app.use('/api/analytics', analyticsRoutesAuth);
// Public analytics routes (for backward compatibility - /by-ip and /anomalies only)
app.use('/api/analytics', analyticsRoutes);
app.use('/api/test', testRoutes);

// Default route
app.get('/', (req, res) => {
  res.json({ message: 'Traffic Monitor API Server' });
});

// Start server
app.listen(PORT, () => {
  console.log(`Server is running on port ${PORT}`);
  
  // Initialize ML Cron Job
  // Runs every 2 minutes: ML analysis → sync blocks
  console.log('[ML] Initializing ML anomaly detection cron job (runs every 2 minutes)...');
  
  cron.schedule('*/2 * * * *', async () => {
    console.log('[ML] Starting scheduled ML analysis...');
    
    try {
      // Step 1: Run ML analysis
      const mlResult = await runML();
      
      if (mlResult.success) {
        console.log('[ML] ML analysis completed successfully');
        
        // Step 2: Wait 3 seconds for MongoDB to sync
        setTimeout(async () => {
          try {
            const syncResult = await syncMLBlocks();
            if (syncResult.success) {
              console.log('[ML] ML blocks synced successfully');
            } else {
              console.error('[ML] Error syncing ML blocks:', syncResult.error);
            }
          } catch (error) {
            console.error('[ML] Error in sync step:', error.message);
          }
        }, 3000);
      } else {
        console.error('[ML] ML analysis failed:', mlResult.error);
      }
    } catch (error) {
      console.error('[ML] Error in ML cron job:', error.message);
    }
  });
  
  console.log('[ML] ML cron job initialized successfully');
});

