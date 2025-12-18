import RequestLog from '../models/RequestLog.js';
import BlockedIP from '../models/BlockedIP.js';
import Website from '../models/Website.js';
import { validateTrackPayload } from '../utils/validateTrackPayload.js';

/**
 * ============================================
 * TRACKING CONTROLLER
 * ============================================
 * 
 * This controller handles incoming tracking requests from external websites.
 * Each request must include a valid websiteKey in the x-website-key header.
 * 
 * === Example middleware for user websites ===
 * 
 * Users should add this middleware to their Express/Node.js applications:
 * 
 * ```javascript
 * app.use((req, res, next) => {
 *   // Send tracking request asynchronously (non-blocking)
 *   fetch("https://YOUR-SERVER-DOMAIN/api/track", {
 *     method: "POST",
 *     headers: {
 *       "Content-Type": "application/json",
 *       "x-website-key": "<THEIR_WEBSITE_KEY>"
 *     },
 *     body: JSON.stringify({
 *       ip: req.ip || req.connection.remoteAddress,
 *       route: req.originalUrl || req.url,
 *       method: req.method,
 *       userAgent: req.headers["user-agent"] || ""
 *     })
 *   }).catch(() => {
 *     // Silently fail - don't block user's request
 *   });
 *   next();
 * });
 * ```
 * 
 * For production, consider:
 * - Using a queue system (Redis/Bull) for better reliability
 * - Adding retry logic
 * - Batching requests
 * - Using environment variables for the tracking URL
 * 
 * ============================================
 */

/**
 * Track a request from an external website
 * POST /api/track
 * 
 * Headers:
 *   x-website-key: string (required) - The unique website key
 * 
 * Body:
 *   ip: string (required) - Client IP address
 *   route: string (required) - Request route/path
 *   method: string (required) - HTTP method (GET, POST, etc.)
 *   userAgent: string (optional) - User agent string
 */
export const trackRequest = async (req, res) => {
  try {
    // 1. Extract websiteKey from headers
    const websiteKey = req.headers['x-website-key'];

    if (!websiteKey) {
      return res.status(400).json({
        success: false,
        message: 'Missing website key. Please include x-website-key header.'
      });
    }

    // 2. Find Website by websiteKey
    const website = await Website.findOne({ websiteKey: websiteKey.trim() });

    if (!website) {
      return res.status(401).json({
        success: false,
        message: 'Invalid website key'
      });
    }

    // 3. Validate payload
    const validation = validateTrackPayload(req.body);

    if (!validation.valid) {
      return res.status(400).json({
        success: false,
        message: validation.error
      });
    }

    const { ip, route, method, userAgent } = req.body;
    const websiteId = website._id;

    // 4. Check if IP is already blocked for THIS website
    const existingBlock = await BlockedIP.findOne({
      websiteId,
      ip
    });

    if (existingBlock) {
      return res.status(403).json({
        success: false,
        message: 'Your IP is blocked for this website',
        reason: existingBlock.reason
      });
    }

    // 5. Per-website DDoS Detection (uses website-specific threshold)
    const WINDOW_MS = (website.ddosWindowSeconds || 20) * 1000;
    const DDoS_THRESHOLD = website.ddosThreshold || 20;
    const windowStart = new Date(Date.now() - WINDOW_MS);

    const requestCount = await RequestLog.countDocuments({
      websiteId,
      ip,
      createdAt: { $gte: windowStart }
    });

    if (requestCount >= DDoS_THRESHOLD) {
      // Block the IP for this website
      await BlockedIP.create({
        websiteId,
        ip,
        reason: 'DDoS threshold exceeded',
        blockedAt: new Date()
      });

      console.log(`[DDoS Detection] IP ${ip} blocked for website ${website.name} (${websiteId}). Total requests in last ${WINDOW_MS / 1000}s: ${requestCount}`);

      return res.status(429).json({
        success: false,
        message: 'Too many requests. IP blocked',
        reason: 'DDoS threshold exceeded'
      });
    }

    // 6. Log the request
    await RequestLog.create({
      websiteId,
      ip,
      route: route.trim(),
      method: method.toUpperCase(),
      userAgent: userAgent || ''
    });

    // 7. Return success
    res.json({
      success: true,
      message: 'Tracked',
      websiteId: websiteId.toString()
    });
  } catch (error) {
    console.error('Error tracking request:', error.message);
    res.status(500).json({
      success: false,
      message: 'Error tracking request',
      error: error.message
    });
  }
};

