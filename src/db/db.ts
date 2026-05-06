/**
 * 数据库初始化和连接模块
 * 使用 better-sqlite3 操作 SQLite 数据库
 */

import Database from 'better-sqlite3';
import * as path from 'path';
import * as fs from 'fs';
import dotenv from 'dotenv';

// 加载环境变量
dotenv.config();

// 数据库文件路径 - 支持环境变量配置
const DB_DIR = process.env.DB_DIR || path.join(__dirname, '../../data');
const DB_PATH = process.env.DB_PATH || path.join(DB_DIR, 'surgery.db');

// 确保数据目录存在
function ensureDataDir(): void {
  if (!fs.existsSync(DB_DIR)) {
    fs.mkdirSync(DB_DIR, { recursive: true });
  }
}

/**
 * 初始化数据库
 * 执行 schema.sql 和 seed.sql
 */
export function initDatabase(): Database.Database {
  ensureDataDir();

  // 如果数据库已存在，先备份
  if (fs.existsSync(DB_PATH)) {
    const backupPath = `${DB_PATH}.backup-${Date.now()}`;
    fs.copyFileSync(DB_PATH, backupPath);
    console.log(`[DB] 数据库已存在，已备份到: ${backupPath}`);
  }

  const db = new Database(DB_PATH);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');

  // 读取并执行 schema
  const schemaPath = path.join(__dirname, 'schema.sql');
  const schema = fs.readFileSync(schemaPath, 'utf-8');
  db.exec(schema);
  console.log('[DB] Schema 创建完成');

  return db;
}

/**
 * 加载种子数据
 */
export function loadSeedData(db: Database.Database): void {
  const seedPath = path.join(__dirname, 'seed.sql');

  if (!fs.existsSync(seedPath)) {
    console.log('[DB] seed.sql 不存在，跳过');
    return;
  }

  const seed = fs.readFileSync(seedPath, 'utf-8');
  db.exec(seed);
  console.log('[DB] 种子数据加载完成');
}

/**
 * 获取数据库连接（单例）
 */
let dbInstance: Database.Database | null = null;

export function getDatabase(): Database.Database {
  if (!dbInstance) {
    dbInstance = initDatabase();
    // 检查是否需要加载种子数据
    const count = dbInstance.prepare('SELECT COUNT(*) as count FROM surgeries').get() as { count: number };
    if (count.count === 0) {
      loadSeedData(dbInstance);
    }
  }
  return dbInstance;
}

/**
 * 关闭数据库连接
 */
export function closeDatabase(): void {
  if (dbInstance) {
    dbInstance.close();
    dbInstance = null;
    console.log('[DB] 数据库连接已关闭');
  }
}

/**
 * 测试数据库连接
 */
export function testConnection(): boolean {
  try {
    const db = getDatabase();
    db.prepare('SELECT 1 as test').get();
    console.log('[DB] 数据库连接测试成功');
    return true;
  } catch (error) {
    console.error('[DB] 数据库连接测试失败:', error);
    return false;
  }
}

// 导出数据库实例的引用
export { dbInstance as db, DB_PATH };
