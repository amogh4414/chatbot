import express from 'express';
import { handleChatStream, getModelsAndPersonas } from '../controllers/chatController.js';

const router = express.Router();

router.post('/stream', handleChatStream);
router.get('/config', getModelsAndPersonas);

export default router;
