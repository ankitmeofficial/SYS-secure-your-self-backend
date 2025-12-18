import express from 'express';
import verifyToken from '../middleware/verifyToken.js';
import {
  getSummary,
  getRecentLogs,
  getTopIPs,
  getTopRoutes
} from '../controllers/analyticsController.js';

const router = express.Router();

// All routes require authentication
router.use(verifyToken);

// GET /api/analytics/summary?websiteId=<id>
router.get('/summary', getSummary);

// GET /api/analytics/recent-logs?websiteId=<id>&limit=<number>
router.get('/recent-logs', getRecentLogs);

// GET /api/analytics/top-ips?websiteId=<id>&limit=<number>
router.get('/top-ips', getTopIPs);

// GET /api/analytics/top-routes?websiteId=<id>&limit=<number>
router.get('/top-routes', getTopRoutes);

export default router;

