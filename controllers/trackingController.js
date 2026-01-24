import RequestLog from '../models/RequestLog.js';
import BlockedIP from '../models/BlockedIP.js';
import Website from '../models/Website.js';
import { validateTrackPayload } from '../utils/validateTrackPayload.js';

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

