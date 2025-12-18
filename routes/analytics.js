import express from 'express';
import RequestLog from '../models/RequestLog.js';
import BlockedIP from '../models/BlockedIP.js';
import { extractIP } from '../utils/ipUtils.js';

const router = express.Router();

// NOTE: /summary route has been moved to analyticsRoutes.js (authenticated route)
// This old route is kept for backward compatibility with /by-ip and /anomalies
// The new /summary route requires authentication and proper websiteId handling

// GET /api/analytics/by-ip?ip=<ipAddress>
// Returns analytics for a specific IP address
router.get('/by-ip', async (req, res) => {
  try {
    let ip = req.query.ip;

    // If no IP provided, use the requesting IP
    if (!ip) {
      ip = extractIP(req);
    }

    const now = new Date();
    const tenSecondsAgo = new Date(now.getTime() - 10000);

    // TODO: Filter by websiteId once tracking integration is complete
    // Get recent requests for this IP (will filter by websiteId in future)
    const lastRequests = await RequestLog.find({ ip })
      .sort({ createdAt: -1 })
      .limit(50)
      .select('route method userAgent createdAt')
      .lean();

    // Count requests in last 10 seconds (will filter by websiteId in future)
    const requestCountLast10Sec = await RequestLog.countDocuments({
      ip,
      createdAt: { $gte: tenSecondsAgo }
    });

    // TODO: Filter by websiteId once tracking integration is complete
    // Check if IP is blocked (will filter by websiteId in future)
    const blockedIP = await BlockedIP.findOne({ ip });
    const isBlocked = !!blockedIP;

    res.json({
      success: true,
      data: {
        ip,
        lastRequests,
        requestCountLast10Sec,
        isBlocked,
        blockedReason: blockedIP?.reason || null,
        blockedAt: blockedIP?.blockedAt || null
      }
    });
  } catch (error) {
    console.error('Error fetching IP analytics:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching IP analytics',
      error: error.message
    });
  }
});

// GET /api/analytics/anomalies?websiteId=<id>
// Returns ML-detected suspicious IPs for a specific website
router.get('/anomalies', async (req, res) => {
  try {
    const { websiteId } = req.query;

    if (!websiteId) {
      return res.status(400).json({
        success: false,
        message: 'websiteId is required'
      });
    }

    // Find all blocked IPs with ML detection reason for this website
    const mlBlockedIPs = await BlockedIP.find({
      websiteId,
      reason: 'ML anomaly detection'
    })
      .select('ip reason blockedAt createdAt')
      .sort({ blockedAt: -1 })
      .lean();

    // Get unique suspicious IPs
    const suspiciousIPs = mlBlockedIPs.map(block => ({
      ip: block.ip,
      websiteId,
      isBlocked: true,
      detectionType: 'ML anomaly detection',
      blockedAt: block.blockedAt || block.createdAt
    }));

    res.json({
      success: true,
      count: suspiciousIPs.length,
      suspiciousIPs
    });
  } catch (error) {
    console.error('Error fetching ML anomalies:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching ML anomalies',
      error: error.message
    });
  }
});

export default router;

