import BlockedIP from '../models/BlockedIP.js';
import { extractIP } from '../utils/ipUtils.js';

/
const blockIPMiddleware = async (req, res, next) => {
  try {
    const ip = extractIP(req);
    const websiteId = req.headers['x-website-id'] || null;
    if (!websiteId) {
      return next();
    }
    const blockedIP = await BlockedIP.findOne({ websiteId, ip });

    if (blockedIP) {
      const allowedReadRoutes = [
        '/api/logs/recent',
        '/api/analytics/summary',
        '/api/analytics/by-ip',
        '/api/ips/blocked',
        '/api/health'
      ];
      
      const allowedWriteRoutes = [
        '/api/ips/unblock' 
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

