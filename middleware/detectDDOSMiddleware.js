import RequestLog from '../models/RequestLog.js';
import BlockedIP from '../models/BlockedIP.js';
import { extractIP } from '../utils/ipUtils.js';

/**
 * Middleware to detect DDoS attacks
 * Checks if IP has made more than 20 requests in the last 20 seconds
 * If threshold exceeded, blocks the IP and returns 429
 */
const detectDDOSMiddleware = async (req, res, next) => {
  try {
    // Extract and normalize IP address
    const ip = extractIP(req);

    // Extract websiteId if provided (e.g., via header); otherwise null
    const websiteId = req.headers['x-website-id'] || null;

    // If we don't know the website, skip DDoS check (fail open)
    if (!websiteId) {
      return next();
    }

    // Calculate time window (20 seconds ago)
    const WINDOW_MS = 20 * 1000;
    const windowStart = new Date(Date.now() - WINDOW_MS);

    // Count requests from this IP in the last 10 seconds for this website
    // NOTE: Currently using null websiteId - will filter by websiteId once tracking is implemented
    const requestCount = await RequestLog.countDocuments({
      websiteId,
      ip,
      createdAt: { $gte: windowStart }
    });

    // DDoS threshold: 20 requests in 20 seconds
    const DDoS_THRESHOLD = 20;

    if (requestCount >= DDoS_THRESHOLD) {
      // TODO: Use websiteId when tracking is implemented
      // Check if already blocked (avoid duplicate entries) for this website
      const existingBlock = await BlockedIP.findOne({ websiteId, ip });
      
      if (!existingBlock) {
        // Block the IP for this website
        const blocked = await BlockedIP.create({
          websiteId,
          ip,
          reason: 'DDoS threshold exceeded',
          blockedAt: new Date()
        });
        console.log(`[DDoS Detection] IP ${ip} blocked for website ${websiteId}. Total requests in last ${WINDOW_MS / 1000}s: ${requestCount}`);
      } else {
        console.log(`[DDoS Detection] IP ${ip} already blocked for website ${websiteId}. Total requests in last ${WINDOW_MS / 1000}s: ${requestCount}`);
      }

      return res.status(429).json({ 
        message: 'Too many requests. IP blocked.',
        reason: 'DDoS threshold exceeded'
      });
    }

    next();
  } catch (error) {
    // If detection fails, allow the request (fail open)
    console.error('Error in detectDDOSMiddleware:', error.message);
    next();
  }
};

export default detectDDOSMiddleware;

