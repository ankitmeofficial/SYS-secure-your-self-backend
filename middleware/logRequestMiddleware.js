import RequestLog from '../models/RequestLog.js';
import { extractIP } from '../utils/ipUtils.js';


const logRequestMiddleware = async (req, res, next) => {
  try {

    const ip = extractIP(req);
    const route = req.originalUrl || req.url;
    const method = req.method;
    const userAgent = req.headers['user-agent'] || '';
    const websiteId = null;
    RequestLog.create({
      websiteId,
      ip,
      route,
      method,
      userAgent
    }).catch(err => {

      if (err.name !== 'ValidationError') {
        console.error('Error logging request:', err.message);
      }
    });

    next();
  } catch (error) {
   
    console.error('Error in logRequestMiddleware:', error.message);
    next();
  }
};

export default logRequestMiddleware;

