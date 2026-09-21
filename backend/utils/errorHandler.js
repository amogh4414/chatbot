import { logger } from './logger.js';

export const errorHandler = (err, req, res, next) => {
  logger.error(`Unhandled Error on ${req.method} ${req.url}:`, err);

  const statusCode = err.statusCode || 500;
  const message = err.message || 'Internal Server Error';

  res.status(statusCode).json({
    success: false,
    error: {
      message,
      code: err.code || 'INTERNAL_ERROR',
      status: statusCode
    }
  });
};
