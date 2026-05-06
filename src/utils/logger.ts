/**
 * 日志工具
 * 支持 chalk 彩色输出和写入 logs/ 目录
 */

import * as fs from 'fs';
import * as path from 'path';
import chalk from 'chalk';

export enum LogLevel {
  DEBUG = 0,
  INFO = 1,
  WARN = 2,
  ERROR = 3,
}

const LOG_LEVEL_NAMES = ['DEBUG', 'INFO', 'WARN', 'ERROR'];
const LOG_LEVEL_COLORS = [chalk.gray, chalk.blue, chalk.yellow, chalk.red];

export interface LoggerOptions {
  level?: LogLevel;
  logDir?: string;
  consoleEnabled?: boolean;
  fileEnabled?: boolean;
}

export class Logger {
  private level: LogLevel;
  private logDir: string;
  private consoleEnabled: boolean;
  private fileEnabled: boolean;
  private currentDate: string;
  private logFilePath: string;
  private requestId: number;

  constructor(options: LoggerOptions = {}) {
    this.level = options.level ?? LogLevel.INFO;
    this.logDir = options.logDir ?? path.join(process.cwd(), 'logs');
    this.consoleEnabled = options.consoleEnabled ?? true;
    this.fileEnabled = options.fileEnabled ?? true;
    this.currentDate = this.getDateString();
    this.logFilePath = path.join(this.logDir, `app-${this.currentDate}.log`);
    this.requestId = 0;

    if (this.fileEnabled) {
      this.ensureLogDir();
    }
  }

  /**
   * 确保日志目录存在
   */
  private ensureLogDir(): void {
    if (!fs.existsSync(this.logDir)) {
      fs.mkdirSync(this.logDir, { recursive: true });
    }
  }

  /**
   * 获取当前日期字符串
   */
  private getDateString(): string {
    return new Date().toISOString().split('T')[0];
  }

  /**
   * 切换日期（每天自动创建新的日志文件）
   */
  private checkDateChange(): void {
    const today = this.getDateString();
    if (today !== this.currentDate) {
      this.currentDate = today;
      this.logFilePath = path.join(this.logDir, `app-${this.currentDate}.log`);
    }
  }

  /**
   * 格式化日志消息
   */
  private formatMessage(level: LogLevel, message: string, meta?: Record<string, unknown>): string {
    const timestamp = new Date().toISOString();
    const levelName = LOG_LEVEL_NAMES[level];
    let formatted = `[${timestamp}] [${levelName}] ${message}`;

    if (meta && Object.keys(meta).length > 0) {
      formatted += ` ${JSON.stringify(meta)}`;
    }

    return formatted;
  }

  /**
   * 写日志到文件
   */
  private writeToFile(message: string): void {
    if (!this.fileEnabled) return;

    this.checkDateChange();

    try {
      fs.appendFileSync(this.logFilePath, message + '\n', 'utf8');
    } catch (_err) {
      // 忽略文件写入错误，避免无限递归
    }
  }

  /**
   * 输出日志（内部使用）
   */
  private log(level: LogLevel, message: string, meta?: Record<string, unknown>): void {
    if (level < this.level) return;

    const formattedMessage = this.formatMessage(level, message, meta);
    const colorFn = LOG_LEVEL_COLORS[level];

    if (this.consoleEnabled) {
      if (level === LogLevel.ERROR) {
        console.error(colorFn(formattedMessage));
      } else if (level === LogLevel.WARN) {
        console.warn(colorFn(formattedMessage));
      } else {
        console.log(colorFn(formattedMessage));
      }
    }

    this.writeToFile(formattedMessage);
  }

  /**
   * 生成请求ID
   */
  generateRequestId(): string {
    return `req-${Date.now()}-${++this.requestId}`;
  }

  /**
   * 调试日志
   */
  debug(message: string, meta?: Record<string, unknown>): void {
    this.log(LogLevel.DEBUG, message, meta);
  }

  /**
   * 信息日志
   */
  info(message: string, meta?: Record<string, unknown>): void {
    this.log(LogLevel.INFO, message, meta);
  }

  /**
   * 警告日志
   */
  warn(message: string, meta?: Record<string, unknown>): void {
    this.log(LogLevel.WARN, message, meta);
  }

  /**
   * 错误日志
   */
  error(message: string, meta?: Record<string, unknown>): void {
    this.log(LogLevel.ERROR, message, meta);
  }

  /**
   * 请求日志（专用于 API 请求）
   */
  requestLog(requestId: string, method: string, path: string, statusCode: number, durationMs: number): void {
    const message = `[${requestId}] ${method} ${path} ${statusCode} - ${durationMs}ms`;
    const level = statusCode >= 500 ? LogLevel.ERROR : statusCode >= 400 ? LogLevel.WARN : LogLevel.INFO;
    this.log(level, message);
  }

  /**
   * 获取日志文件路径
   */
  getLogFilePath(): string {
    return this.logFilePath;
  }

  /**
   * 设置日志级别
   */
  setLevel(level: LogLevel): void {
    this.level = level;
  }
}

// 导出单例
export const logger = new Logger();

// 导出 requestLogger 变体（带请求上下文）
export class RequestLogger {
  private requestId: string;
  private logger: Logger;

  constructor(requestId: string, parentLogger?: Logger) {
    this.requestId = requestId;
    this.logger = parentLogger ?? logger;
  }

  debug(message: string, meta?: Record<string, unknown>): void {
    this.logger.debug(`[${this.requestId}] ${message}`, meta);
  }

  info(message: string, meta?: Record<string, unknown>): void {
    this.logger.info(`[${this.requestId}] ${message}`, meta);
  }

  warn(message: string, meta?: Record<string, unknown>): void {
    this.logger.warn(`[${this.requestId}] ${message}`, meta);
  }

  error(message: string, meta?: Record<string, unknown>): void {
    this.logger.error(`[${this.requestId}] ${message}`, meta);
  }
}
