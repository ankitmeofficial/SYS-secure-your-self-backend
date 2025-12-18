/**
 * Validate tracking payload
 * @param {Object} body - Request body
 * @returns {Object} - { valid: boolean, error?: string }
 */
export const validateTrackPayload = (body) => {
  const { ip, route, method, userAgent } = body;

  // Check required fields
  if (!ip) {
    return { valid: false, error: 'IP address is required' };
  }

  if (!route) {
    return { valid: false, error: 'Route is required' };
  }

  if (!method) {
    return { valid: false, error: 'HTTP method is required' };
  }

  // Validate IP format (basic validation)
  const ipRegex = /^(?:(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.){3}(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)$|^([0-9a-fA-F]{1,4}:){7}[0-9a-fA-F]{1,4}$|^::1$|^127\.0\.0\.1$/;
  if (!ipRegex.test(ip)) {
    return { valid: false, error: 'Invalid IP address format' };
  }

  // Validate HTTP method
  const validMethods = ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'HEAD', 'OPTIONS'];
  if (!validMethods.includes(method.toUpperCase())) {
    return { valid: false, error: 'Invalid HTTP method' };
  }

  // Validate route (should be a string)
  if (typeof route !== 'string' || route.length === 0) {
    return { valid: false, error: 'Route must be a non-empty string' };
  }

  // userAgent is optional, but if provided should be a string
  if (userAgent !== undefined && typeof userAgent !== 'string') {
    return { valid: false, error: 'User agent must be a string' };
  }

  return { valid: true };
};

