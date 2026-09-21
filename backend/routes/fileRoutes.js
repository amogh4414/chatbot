import express from 'express';
import multer from 'multer';
import { handleFileUpload } from '../controllers/fileController.js';

const router = express.Router();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 25 * 1024 * 1024 } // 25MB max
});

router.post('/upload', upload.single('file'), handleFileUpload);

export default router;
