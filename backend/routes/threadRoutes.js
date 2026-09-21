import express from 'express';
import {
  getThreads,
  getThreadDetails,
  updateThread,
  togglePin,
  deleteThread,
  exportThread
} from '../controllers/threadController.js';

const router = express.Router();

router.get('/', getThreads);
router.get('/:threadId', getThreadDetails);
router.patch('/:threadId', updateThread);
router.post('/:threadId/pin', togglePin);
router.delete('/:threadId', deleteThread);
router.get('/:threadId/export', exportThread);

export default router;
