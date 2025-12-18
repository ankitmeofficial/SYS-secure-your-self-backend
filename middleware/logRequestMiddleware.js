import RequestLog from '../models/RequestLog.js';
import { extractIP } from '../utils/ipUtils.js';

/**
 * Middleware to log all incoming requests
 * Extracts IP, route, method, and userAgent and saves to RequestLog
 */
const logRequestMiddleware = async (req, res, next) => {
  try {
    // Extract and normalize IP address
    const ip = extractIP(req);

    // Extract route, method, and userAgent
    const route = req.originalUrl || req.url;
    const method = req.method;
    const userAgent = req.headers['user-agent'] || '';

    // TODO: Extract websiteId from request (e.g., from tracking key in headers or query params)
    // For now, set to null as placeholder until tracking integration is implemented
    const websiteId = null;

    // Save to database (non-blocking)
    // NOTE: This will fail validation until websiteId is properly extracted
    // Temporarily using try-catch to handle validation errors
    RequestLog.create({
      websiteId,
      ip,
      route,
      method,
      userAgent
    }).catch(err => {
      // Log error but don't block the request
      // Expected to fail until websiteId tracking is implemented
      if (err.name !== 'ValidationError') {
        console.error('Error logging request:', err.message);
      }
    });

    next();
  } catch (error) {
    // If middleware fails, still continue to next middleware
    console.error('Error in logRequestMiddleware:', error.message);
    next();
  }
};

export default logRequestMiddleware;

