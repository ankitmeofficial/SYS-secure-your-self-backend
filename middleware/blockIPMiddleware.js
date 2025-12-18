import BlockedIP from '../models/BlockedIP.js';
import { extractIP } from '../utils/ipUtils.js';

/**
 * Middleware to check if the requesting IP is blocked
 * Returns 403 if IP is found in BlockedIP collection
 * Allows read-only dashboard routes to be accessed even when blocked
 */
const blockIPMiddleware = async (req, res, next) => {
  try {
    // Extract and normalize IP address
    const ip = extractIP(req);

    // Extract websiteId if provided (e.g., via header); otherwise null
    const websiteId = req.headers['x-website-id'] || null;

    // If we don't know the website, fail open (do not block globally)
    if (!websiteId) {
      return next();
    }

    // Check if IP is blocked for this website
    const blockedIP = await BlockedIP.findOne({ websiteId, ip });

    if (blockedIP) {
      // Allow read-only dashboard routes even when blocked
      // This allows users to see their blocked status and unblock themselves
      const allowedReadRoutes = [
        '/api/logs/recent',
        '/api/analytics/summary',
        '/api/analytics/by-ip',
        '/api/ips/blocked',
        '/api/health'
      ];
      
      const allowedWriteRoutes = [
        '/api/ips/unblock'  // Allow users to unblock themselves
      ];
      
      const isAllowedReadRoute = allowedReadRoutes.some(route => req.path.startsWith(route));
      const isAllowedWriteRoute = allowedWriteRoutes.some(route => req.path.startsWith(route));
      
      // Allow GET requests to dashboard routes
      if (isAllowedReadRoute && req.method === 'GET') {
        // Add blocked status to response headers for frontend to detect
        res.setHeader('X-IP-Blocked', 'true');
        res.setHeader('X-Block-Reason', blockedIP.reason);
        return next();
      }
      
      // Allow POST to unblock endpoint so users can unblock themselves
      if (isAllowedWriteRoute && req.method === 'POST') {
        return next();
      }
      
      // Block all other requests
      return res.status(403).json({ 
        message: 'Your IP is blocked',
        reason: blockedIP.reason
      });
    }

    next();
  } catch (error) {
    // If check fails, allow the request (fail open)
    console.error('Error in blockIPMiddleware:', error.message);
    next();
  }
};

export default blockIPMiddleware;

