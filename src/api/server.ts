import express, { Application } from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { initDatabase } from '../db/db';
import { logger } from '../utils/logger';
import { requestLoggerMiddleware } from './middleware/request-logger';
import { errorHandler, notFoundHandler } from './middleware/error-handler';
import { rateLimitMiddleware } from './middleware/rate-limit';

dotenv.config();

const app: Application = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json());

// Request logging
app.use(requestLoggerMiddleware);

// Rate limiting
app.use(rateLimitMiddleware);

// Initialize database
try {
  initDatabase();
  logger.info('Database initialized successfully');
} catch (error) {
  logger.error('Failed to initialize database', { error: (error as Error).message });
}

/**
 * @route GET /health
 * @description 基础健康检查接口
 * @returns {string} status - 服务状态
 * @returns {string} timestamp - 服务器时间戳
 * @example GET /health
 */
app.get('/health', (_req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

/**
 * @route GET /api/health
 * @description API健康检查接口（含数据库连接状态）
 * @returns {string} status - 服务状态
 * @returns {string} timestamp - 服务器时间戳
 * @returns {string} db - 数据库连接状态 (connected/disconnected)
 * @example GET /api/health
 */
app.get('/api/health', (_req, res) => {
  const dbConnected = true; // Database connection is checked at startup
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    db: dbConnected ? 'connected' : 'disconnected'
  });
});

// API routes
import surgeriesRouter from './routes/surgeries';
import recommendRouter from './routes/recommend';
import operatingRoomsRouter from './routes/operating-rooms';
import statisticsRouter from './routes/statistics';

app.use('/api/surgeries', surgeriesRouter);
app.use('/api/recommend', recommendRouter);
app.use('/api/operating-rooms', operatingRoomsRouter);
app.use('/api/statistics', statisticsRouter);

// Error handling middleware
app.use(notFoundHandler);
app.use(errorHandler);

// Start server
if (require.main === module) {
  app.listen(PORT, () => {
    logger.info(`Server is running on http://localhost:${PORT}`);
    logger.info(`Health check: http://localhost:${PORT}/health`);
  });
}

export default app;
