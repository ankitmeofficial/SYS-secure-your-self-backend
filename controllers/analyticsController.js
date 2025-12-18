import RequestLog from '../models/RequestLog.js';
import BlockedIP from '../models/BlockedIP.js';
import Website from '../models/Website.js';
import mongoose from 'mongoose';

/**
 * Helper function to verify user owns the website
 * @param {string} websiteId - Website ID to check
 * @param {string} userId - User ID from request
 * @returns {Promise<Object>} Website object if owned by user
 * @throws {Error} If website not found or not owned by user
 */
const verifyWebsiteOwnership = async (websiteId, userId) => {
  if (!websiteId) {
    throw new Error('Website ID is required');
  }

  if (!mongoose.Types.ObjectId.isValid(websiteId)) {
    throw new Error('Invalid website ID format');
  }

  const website = await Website.findOne({
    _id: websiteId,
    userId: userId
  });

  if (!website) {
    throw new Error('Website not found or you do not have permission to access it');
  }

  return website;
};

/**
 * GET /api/analytics/summary
 * Get aggregated analytics summary for a website
 * Requires: websiteId (query param)
 * Auth: Required (user must own website)
 */
export const getSummary = async (req, res) => {
  try {
    const { websiteId } = req.query;
    if (!websiteId) {
      return res.status(400).json({ success: false, message: "websiteId required" });
    }

    // Verify website belongs to logged-in user
    const website = await Website.findOne({ _id: websiteId, userId: req.user._id });
    if (!website) {
      return res.status(403).json({ success: false, message: "Unauthorized" });
    }

    // Use website._id (ObjectId) for all queries to ensure type consistency
    const websiteIdObj = website._id;

    const now = new Date();
    const tenMinAgo = new Date(now.getTime() - 10 * 60 * 1000);
    const sixtyMinAgo = new Date(now.getTime() - 60 * 60 * 1000);

    // Debug: Test if ANY data exists for this website (no time filter)
    const totalRequestsAllTime = await RequestLog.countDocuments({ websiteId: websiteIdObj });
    console.log(`[getSummary] Debug - Total requests for website (all time): ${totalRequestsAllTime}`);
    console.log(`[getSummary] websiteId: ${websiteId}, websiteIdObj: ${websiteIdObj}`);
    console.log(`[getSummary] Time window - now: ${now.toISOString()}, tenMinAgo: ${tenMinAgo.toISOString()}`);

    // 1. Requests in last 10 minutes
    // Use websiteIdObj (ObjectId) for consistent matching
    const totalRequestsLast10Min = await RequestLog.countDocuments({
      websiteId: websiteIdObj,
      createdAt: { $gte: tenMinAgo }
    });

    // 2. Unique IPs in last 10 min
    // Use websiteIdObj (ObjectId) for consistent matching
    const uniqueIPsLast10Min = (
      await RequestLog.distinct("ip", {
        websiteId: websiteIdObj,
        createdAt: { $gte: tenMinAgo }
      })
    ).length;

    // 3. Blocked IP count
    // Use websiteIdObj (ObjectId) for consistent matching
    const blockedIPCountTotal = await BlockedIP.countDocuments({ websiteId: websiteIdObj });

    // 4. Last Activity (no time filter - get most recent log)
    // Use websiteIdObj (ObjectId) for consistent matching
    const lastLog = await RequestLog.findOne({ websiteId: websiteIdObj }).sort({ createdAt: -1 });
    const lastRequestAt = lastLog ? lastLog.createdAt : null;

    // Debug: Log results and check if lastLog exists
    if (lastLog) {
      console.log(`[getSummary] Last log found - createdAt: ${lastLog.createdAt.toISOString()}, age: ${Math.round((now - lastLog.createdAt) / 1000 / 60)} minutes ago`);
    } else {
      console.log(`[getSummary] No logs found for websiteId: ${websiteIdObj}`);
    }
    console.log(`[getSummary] Results - totalRequestsLast10Min: ${totalRequestsLast10Min}, uniqueIPs: ${uniqueIPsLast10Min}, lastRequestAt: ${lastRequestAt}`);

    // 5. Requests per minute (group by minute for last 60 min)
    // Use websiteIdObj (ObjectId) for consistent matching
    const rpm = await RequestLog.aggregate([
      {
        $match: {
          websiteId: websiteIdObj,
          createdAt: { $gte: sixtyMinAgo }
        }
      },
      {
        $group: {
          _id: {
            minute: {
              $dateToString: { format: "%Y-%m-%dT%H:%M:00.000Z", date: "$createdAt", timezone: "UTC" }
            }
          },
          count: { $sum: 1 }
        }
      },
      { $sort: { "_id.minute": 1 } }
    ]);

    // Map results with defensive checks
    const requestsPerMinute = rpm.map(item => {
      const timestamp = item._id?.minute || item._id;
      const count = item.count || 0;
      
      // Ensure timestamp is valid ISO string
      if (!timestamp || typeof timestamp !== 'string') {
        console.warn('Invalid timestamp in aggregation result:', item);
        return null;
      }
      
      return {
        timestamp: timestamp,
        count: count
      };
    }).filter(item => item !== null); // Remove any null entries

    return res.json({
      success: true,
      data: {
        totalRequestsLast10Min,
        uniqueIPsLast10Min,
        blockedIPCountTotal,
        lastRequestAt,
        requestsPerMinute
      }
    });

  } catch (err) {
    console.error("SUMMARY ERR:", err);
    return res.status(500).json({ success: false, message: "Internal Server Error" });
  }
};

/**
 * GET /api/analytics/recent-logs
 * Get recent request logs for a website
 * Requires: websiteId (query param), limit (optional, default 50)
 * Auth: Required (user must own website)
 */
export const getRecentLogs = async (req, res) => {
  try {
    const { websiteId, limit = 50 } = req.query;
    const userId = req.user._id;

    // Verify ownership
    await verifyWebsiteOwnership(websiteId, userId);

    const limitNum = parseInt(limit, 10) || 50;
    const maxLimit = 200; // Prevent excessive queries
    const finalLimit = Math.min(limitNum, maxLimit);

    const logs = await RequestLog.find({
      websiteId
    })
      .sort({ createdAt: -1 })
      .limit(finalLimit)
      .select('ip route method userAgent createdAt')
      .lean();

    res.json({
      success: true,
      count: logs.length,
      logs
    });
  } catch (error) {
    console.error('Error fetching recent logs:', error.message);
    
    if (error.message.includes('required') || error.message.includes('not found') || error.message.includes('permission')) {
      return res.status(400).json({
        success: false,
        message: error.message
      });
    }

    res.status(500).json({
      success: false,
      message: 'Error fetching recent logs',
      error: error.message
    });
  }
};

/**
 * GET /api/analytics/top-ips
 * Get top IPs by request count for a website
 * Requires: websiteId (query param), limit (optional, default 5)
 * Auth: Required (user must own website)
 */
export const getTopIPs = async (req, res) => {
  try {
    const { websiteId, limit = 5 } = req.query;
    const userId = req.user._id;

    // Verify ownership
    await verifyWebsiteOwnership(websiteId, userId);

    const limitNum = parseInt(limit, 10) || 5;
    const maxLimit = 20;
    const finalLimit = Math.min(limitNum, maxLimit);

    const last60Min = new Date(Date.now() - 60 * 60 * 1000);

    // Aggregate to get top IPs
    const topIPs = await RequestLog.aggregate([
      {
        $match: {
          websiteId: new mongoose.Types.ObjectId(websiteId),
          createdAt: { $gte: last60Min }
        }
      },
      {
        $group: {
          _id: '$ip',
          count: { $sum: 1 }
        }
      },
      {
        $sort: { count: -1 }
      },
      {
        $limit: finalLimit
      },
      {
        $project: {
          _id: 0,
          ip: '$_id',
          count: 1
        }
      }
    ]);

    res.json({
      success: true,
      count: topIPs.length,
      topIPs
    });
  } catch (error) {
    console.error('Error fetching top IPs:', error.message);
    
    if (error.message.includes('required') || error.message.includes('not found') || error.message.includes('permission')) {
      return res.status(400).json({
        success: false,
        message: error.message
      });
    }

    res.status(500).json({
      success: false,
      message: 'Error fetching top IPs',
      error: error.message
    });
  }
};

/**
 * GET /api/analytics/top-routes
 * Get top routes by request count for a website
 * Requires: websiteId (query param), limit (optional, default 5)
 * Auth: Required (user must own website)
 */
export const getTopRoutes = async (req, res) => {
  try {
    const { websiteId, limit = 5 } = req.query;
    const userId = req.user._id;

    // Verify ownership
    await verifyWebsiteOwnership(websiteId, userId);

    const limitNum = parseInt(limit, 10) || 5;
    const maxLimit = 20;
    const finalLimit = Math.min(limitNum, maxLimit);

    const last60Min = new Date(Date.now() - 60 * 60 * 1000);

    // Aggregate to get top routes
    const topRoutes = await RequestLog.aggregate([
      {
        $match: {
          websiteId: new mongoose.Types.ObjectId(websiteId),
          createdAt: { $gte: last60Min }
        }
      },
      {
        $group: {
          _id: '$route',
          count: { $sum: 1 }
        }
      },
      {
        $sort: { count: -1 }
      },
      {
        $limit: finalLimit
      },
      {
        $project: {
          _id: 0,
          route: '$_id',
          count: 1
        }
      }
    ]);

    res.json({
      success: true,
      count: topRoutes.length,
      topRoutes
    });
  } catch (error) {
    console.error('Error fetching top routes:', error.message);
    
    if (error.message.includes('required') || error.message.includes('not found') || error.message.includes('permission')) {
      return res.status(400).json({
        success: false,
        message: error.message
      });
    }

    res.status(500).json({
      success: false,
      message: 'Error fetching top routes',
      error: error.message
    });
  }
};

