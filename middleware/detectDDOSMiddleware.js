import RequestLog from '../models/RequestLog.js';
import BlockedIP from '../models/BlockedIP.js';
import { extractIP } from '../utils/ipUtils.js';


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
    const requestCount = await RequestLog.countDocuments({
      websiteId,
      ip,
      createdAt: { $gte: windowStart }
    });

    // DDoS threshold: 20 requests in 20 seconds
    const DDoS_THRESHOLD = 20;

    if (requestCount >= DDoS_THRESHOLD) {
      const existingBlock = await BlockedIP.findOne({ websiteId, ip });
      if (!existingBlock) {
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

