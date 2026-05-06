/**
 * 请求日志中间件
 */

import { Request, Response, NextFunction } from 'express';
import { logger, RequestLogger } from '../../utils/logger';

// 将 requestId 附加到请求对象
declare global {
  namespace Express {
    interface Request {
      requestId: string;
      reqLogger: RequestLogger;
    }
  }
}

/**
 * 请求日志中间件
 * 为每个请求生成唯一 requestId，并记录请求和响应日志
 */
export function requestLoggerMiddleware(req: Request, res: Response, next: NextFunction): void {
  // 生成请求ID
  const requestId = logger.generateRequestId();
  req.requestId = requestId;
  req.reqLogger = new RequestLogger(requestId);

  // 记录请求开始
  req.reqLogger.info(`--> ${req.method} ${req.path}`, {
    query: req.query,
    ip: req.ip,
  });

  // 记录响应完成
  const startTime = Date.now();

  res.on('finish', () => {
    const durationMs = Date.now() - startTime;
    logger.requestLog(requestId, req.method, req.path, res.statusCode, durationMs);

    if (res.statusCode >= 400) {
      req.reqLogger.warn(`<-- ${req.method} ${req.path} ${res.statusCode} - ${durationMs}ms`);
    } else {
      req.reqLogger.info(`<-- ${req.method} ${req.path} ${res.statusCode} - ${durationMs}ms`);
    }
  });

  next();
}

/**
 * 忽略健康检查路径的日志中间件（可选使用）
 */
export function healthCheckLoggerMiddleware(req: Request, res: Response, next: NextFunction): void {
  if (req.path === '/health' || req.path === '/api/health') {
    return next();
  }
  return requestLoggerMiddleware(req, res, next);
}
