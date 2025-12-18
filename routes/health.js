import express from 'express';

const router = express.Router();

// GET /api/health
router.get('/', (req, res) => {
  res.json({ status: 'ok' });
});

export default router;

