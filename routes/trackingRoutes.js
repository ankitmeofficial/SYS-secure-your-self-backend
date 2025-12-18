import express from 'express';
import { trackRequest } from '../controllers/trackingController.js';

const router = express.Router();

/**
 * Tracking Routes
 * 
 * These routes are called by external websites to track traffic.
 * NO AUTHENTICATION REQUIRED - uses websiteKey instead.
 */

// POST /api/track
// Track a request from an external website
router.post('/track', trackRequest);

export default router;

