import express from 'express';

const router = express.Router();

// GET /api/test/ping
// Simple test endpoint for load testing
router.get('/ping', (req, res) => {
  res.json({ 
    message: 'pong', 
    time: new Date().toISOString() 
  });
});

export default router;

