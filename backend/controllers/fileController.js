import { parseFileContent } from '../services/fileParserService.js';
import { logger } from '../utils/logger.js';

export const handleFileUpload = async (req, res, next) => {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, error: 'No file uploaded' });
    }

    const parsedData = await parseFileContent(req.file);

    res.json({
      success: true,
      file: {
        id: `file-${Date.now()}-${Math.random().toString(36).substr(2, 6)}`,
        ...parsedData
      }
    });
  } catch (error) {
    logger.error('File upload controller error:', error);
    next(error);
  }
};
