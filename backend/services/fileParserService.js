import pdfParse from 'pdf-parse/lib/pdf-parse.js';
import { logger } from '../utils/logger.js';

export const parseFileContent = async (file) => {
  const { originalname, mimetype, buffer, size } = file;
  logger.info(`Parsing file: ${originalname} (${mimetype}, ${size} bytes)`);

  let extractedText = '';
  const fileExtension = originalname.split('.').pop()?.toLowerCase() || '';

  try {
    if (mimetype === 'application/pdf' || fileExtension === 'pdf') {
      const pdfData = await pdfParse(buffer);
      extractedText = pdfData.text || '';
    } else if (
      mimetype.startsWith('text/') ||
      ['txt', 'md', 'csv', 'json', 'js', 'jsx', 'ts', 'tsx', 'html', 'css', 'py', 'java', 'c', 'cpp', 'rs', 'go', 'sql', 'sh', 'yaml', 'yml'].includes(fileExtension)
    ) {
      extractedText = buffer.toString('utf-8');
    } else if (mimetype.startsWith('image/')) {
      const base64Image = buffer.toString('base64');
      extractedText = `[Image Attached: ${originalname} (${mimetype}), Size: ${size} bytes]`;
      return {
        filename: originalname,
        type: mimetype,
        size,
        extension: fileExtension,
        isImage: true,
        preview: `data:${mimetype};base64,${base64Image}`,
        extractedText: `Attached image: ${originalname}`,
        charCount: extractedText.length
      };
    } else {
      extractedText = buffer.toString('utf-8').replace(/[^\x20-\x7E\t\n\r]/g, '');
    }

    // Clean up excessive whitespace
    const cleanText = extractedText.trim();
    const truncatedText = cleanText.length > 50000 
      ? cleanText.substring(0, 50000) + '\n\n... [Content truncated for context window limits]' 
      : cleanText;

    return {
      filename: originalname,
      type: mimetype,
      size,
      extension: fileExtension,
      isImage: false,
      preview: truncatedText.substring(0, 300) + (truncatedText.length > 300 ? '...' : ''),
      extractedText: truncatedText,
      charCount: truncatedText.length
    };
  } catch (error) {
    logger.error(`Error parsing file ${originalname}:`, error);
    return {
      filename: originalname,
      type: mimetype,
      size,
      extension: fileExtension,
      isImage: false,
      preview: `Failed to extract text: ${error.message}`,
      extractedText: `[Error reading ${originalname}: ${error.message}]`,
      charCount: 0
    };
  }
};
