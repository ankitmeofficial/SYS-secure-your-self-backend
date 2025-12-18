import express from 'express';
import RequestLog from '../models/RequestLog.js';

const router = express.Router();

// GET /api/logs/recent?limit=100
// Get latest logs sorted by time descending
router.get('/recent', async (req, res) => {
  try {
    const limit = parseInt(req.query.limit) || 100;
    const maxLimit = 1000; // Maximum limit to prevent abuse
    const finalLimit = Math.min(limit, maxLimit);

    const logs = await RequestLog.find()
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
    console.error('Error fetching logs:', error.message);
    res.status(500).json({
      success: false,
      message: 'Error fetching logs',
      error: error.message
    });
  }
});

export default router;

