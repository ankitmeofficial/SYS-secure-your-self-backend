import express from 'express';
import BlockedIP from '../models/BlockedIP.js';
import Website from '../models/Website.js';
import { extractIP } from '../utils/ipUtils.js';

const router = express.Router();

// GET /api/ips/blocked
// Get list of all blocked IPs (optionally filtered by websiteId)
router.get('/blocked', async (req, res) => {
  try {
    const requestingIP = extractIP(req);
    const { websiteId } = req.query;
    
    const query = {};
    if (websiteId) {
      query.websiteId = websiteId;
    }
    
    const blockedIPs = await BlockedIP.find(query)
      .sort({ blockedAt: -1 })
      .select('ip reason blockedAt createdAt websiteId')
      .lean();

    console.log(`[BlockedIPs API] Request from IP: ${requestingIP}`);
    console.log(`[BlockedIPs API] Found ${blockedIPs.length} blocked IPs in database`);
    if (blockedIPs.length > 0) {
      console.log(`[BlockedIPs API] Blocked IPs:`, blockedIPs.map(b => b.ip));
      // Check if requesting IP is in the list
      const isRequestingIPBlocked = blockedIPs.some(b => b.ip === requestingIP);
      console.log(`[BlockedIPs API] Requesting IP (${requestingIP}) is blocked: ${isRequestingIPBlocked}`);
    }

    res.json({
      success: true,
      count: blockedIPs.length,
      blockedIPs,
      requestingIP // Include for debugging
    });
  } catch (error) {
    console.error('Error fetching blocked IPs:', error.message);
    res.status(500).json({
      success: false,
      message: 'Error fetching blocked IPs',
      error: error.message
    });
  }
});

// GET /api/ips/check
// Check if an IP is blocked for the given website
// Accepts:
//   - Header: x-website-key (preferred)
//   - Query: ?ip=<ipAddress> (if omitted, uses requesting IP)
router.get('/check', async (req, res) => {
  try {
    const websiteKey = req.headers['x-website-key'] || req.query.websiteKey;
    if (!websiteKey) {
      return res.status(400).json({
        success: false,
        message: 'websiteKey is required (send in x-website-key header or websiteKey query param)'
      });
    }

    // Find website by key
    const website = await Website.findOne({ websiteKey: websiteKey.trim() });
    if (!website) {
      return res.status(401).json({
        success: false,
        message: 'Invalid website key'
      });
    }

    // Determine IP to check
    let ip = req.query.ip;
    if (!ip) {
      ip = extractIP(req);
    }

    if (!ip) {
      return res.status(400).json({
        success: false,
        message: 'IP address is required (query param "ip" or resolvable from request)'
      });
    }

    // Check if IP is blocked for this website
    const blockedIP = await BlockedIP.findOne({
      websiteId: website._id,
      ip
    });

    return res.json({
      success: true,
      blocked: !!blockedIP,
      ip,
      websiteId: website._id.toString(),
      reason: blockedIP?.reason || null,
      blockedAt: blockedIP?.blockedAt || null
    });
  } catch (error) {
    console.error('Error checking IP block status:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Error checking IP block status',
      error: error.message
    });
  }
});

// POST /api/ips/block
// Manually block an IP address for a website
// Body: { websiteId: "...", ip: "192.168.1.1", reason: "Manual block" }
router.post('/block', async (req, res) => {
  try {
    const { websiteId, ip, reason } = req.body;

    if (!websiteId || !ip) {
      return res.status(400).json({
        success: false,
        message: 'websiteId and IP address are required'
      });
    }

    // Check if already blocked
    const existing = await BlockedIP.findOne({ websiteId, ip });
    if (existing) {
      return res.status(400).json({
        success: false,
        message: 'IP is already blocked for this website'
      });
    }

    // Create block
    const blocked = await BlockedIP.create({
      websiteId,
      ip,
      reason: reason || 'Manual block',
      blockedAt: new Date()
    });

    res.json({
      success: true,
      message: `IP ${ip} has been blocked for this website`,
      blockedIP: blocked
    });
  } catch (error) {
    console.error('Error blocking IP:', error.message);
    res.status(500).json({
      success: false,
      message: 'Error blocking IP',
      error: error.message
    });
  }
});

// POST /api/ips/unblock
// Unblock an IP address
// Body: { websiteId: "...", ip: "192.168.1.1" }
router.post('/unblock', async (req, res) => {
  try {
    const { websiteId, ip } = req.body;

    if (!ip) {
      return res.status(400).json({
        success: false,
        message: 'IP address is required'
      });
    }

    // Build query - if websiteId provided, filter by it
    const query = { ip };
    if (websiteId) {
      query.websiteId = websiteId;
    }

    const result = await BlockedIP.deleteOne(query);

    if (result.deletedCount === 0) {
      return res.status(404).json({
        success: false,
        message: 'IP address not found in blocked list'
      });
    }

    res.json({
      success: true,
      message: `IP ${ip} has been unblocked`,
      ip
    });
  } catch (error) {
    console.error('Error unblocking IP:', error.message);
    res.status(500).json({
      success: false,
      message: 'Error unblocking IP',
      error: error.message
    });
  }
});

export default router;

