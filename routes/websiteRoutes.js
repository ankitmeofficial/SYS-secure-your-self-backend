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
router.use(verifyToken);
router.post('/create', createWebsite);
router.get('/my', getMyWebsites);
router.get('/test/:websiteId', testIntegration);
router.put('/:id/ddos-threshold', updateDDoSThreshold);
router.delete('/:id', deleteWebsite);

export default router;

