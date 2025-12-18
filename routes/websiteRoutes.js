import express from 'express';
import verifyToken from '../middleware/verifyToken.js';
import {
  createWebsite,
  getMyWebsites,
  testIntegration,
  deleteWebsite,
  updateDDoSThreshold
} from '../controllers/websiteController.js';

const router = express.Router();

// All routes require authentication
router.use(verifyToken);

// POST /api/websites/create
router.post('/create', createWebsite);

// GET /api/websites/my
router.get('/my', getMyWebsites);

// GET /api/websites/test/:websiteId
router.get('/test/:websiteId', testIntegration);

// PUT /api/websites/:id/ddos-threshold
router.put('/:id/ddos-threshold', updateDDoSThreshold);

// DELETE /api/websites/:id
router.delete('/:id', deleteWebsite);

export default router;

