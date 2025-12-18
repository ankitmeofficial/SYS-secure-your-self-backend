/**
 * Utility functions for IP address extraction and normalization
 */

/**
 * Extract and normalize IP address from request
 * Handles IPv6 localhost (::1) and converts to IPv4 (127.0.0.1)
 * Also handles X-Forwarded-For headers for proxied requests
 */
export const extractIP = (req) => {
  let ip = req.headers['x-forwarded-for']?.split(',')[0]?.trim() || 
           req.connection?.remoteAddress || 
           req.socket?.remoteAddress ||
           req.ip ||
           'unknown';

  // Normalize IPv6 localhost to IPv4
  if (ip === '::1' || ip === '::ffff:127.0.0.1') {
    ip = '127.0.0.1';
  }

  // Remove IPv6 prefix if present
  if (ip.startsWith('::ffff:')) {
    ip = ip.replace('::ffff:', '');
  }

  return ip;
};

