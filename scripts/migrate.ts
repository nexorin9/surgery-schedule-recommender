/**
 * 数据库迁移脚本
 * 支持版本化管理数据库结构
 *
 * 用法：
 *   npx ts-node scripts/migrate.ts              # 显示帮助
 *   npx ts-node scripts/migrate.ts up           # 执行所有未应用的迁移
 *   npx ts-node scripts/migrate.ts down        # 回滚最后一次迁移
 *   npx ts-node scripts/migrate.ts status      # 查看迁移状态
 *   npx ts-node scripts/migrate.ts create <name>  # 创建新迁移文件
 */

import Database from 'better-sqlite3';
import * as path from 'path';
import * as fs from 'fs';

// ============== 配置 ==============
const MIGRATIONS_DIR = path.join(__dirname, '../migrations');
const MIGRATIONS_TABLE = 'schema_migrations';

// ============== 数据库连接 ==============
function getDBPath(): string {
  const envPath = process.env.DB_PATH;
  if (envPath) return envPath;
  const projectRoot = path.join(__dirname, '..');
  return path.join(projectRoot, 'data', 'surgery.db');
}

function getDatabase(): Database.Database {
  const dbPath = getDBPath();
  if (!fs.existsSync(dbPath)) {
    console.error(`[ERROR] 数据库不存在: ${dbPath}`);
    console.error('[ERROR] 请先运行 npm run init 或确保数据库已初始化');
    process.exit(1);
  }
  const db = new Database(dbPath);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');
  return db;
}

// ============== 迁移记录表 ==============
function ensureMigrationsTable(db: Database.Database): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS ${MIGRATIONS_TABLE} (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      version TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      applied_at TEXT DEFAULT CURRENT_TIMESTAMP,
      rolled_back_at TEXT
    )
  `);
}

// ============== 内置迁移 ==============
interface Migration {
  version: string;
  name: string;
  up: string;
  down: string;
}

const MIGRATIONS: Migration[] = [
  {
    version: '20260506_001',
    name: 'add_surgery_notes_index',
    up: `
      CREATE INDEX IF NOT EXISTS idx_surgeries_notes ON surgeries(notes);
    `,
    down: `
      DROP INDEX IF EXISTS idx_surgeries_notes;
    `
  },
  {
    version: '20260506_002',
    name: 'add_surgery_urgency_index',
    up: `
      CREATE INDEX IF NOT EXISTS idx_surgeries_urgency ON surgeries(urgency_level);
    `,
    down: `
      DROP INDEX IF EXISTS idx_surgeries_urgency;
    `
  },
  {
    version: '20260506_003',
    name: 'add_surgeon_name_index',
    up: `
      CREATE INDEX IF NOT EXISTS idx_surgeries_surgeon ON surgeries(surgeon_name);
    `,
    down: `
      DROP INDEX IF EXISTS idx_surgeries_surgeon;
    `
  },
  {
    version: '20260506_004',
    name: 'add_recommendation_timestamp',
    up: `
      ALTER TABLE recommendation_history ADD COLUMN responded_at TEXT;
    `,
    down: `
      -- SQLite 不支持 DROP COLUMN，直接忽略
    `
  },
  {
    version: '20260506_005',
    name: 'create_audit_log_table',
    up: `
      CREATE TABLE IF NOT EXISTS audit_log (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        table_name TEXT NOT NULL,
        record_id INTEGER,
        action TEXT NOT NULL,
        old_data TEXT,
        new_data TEXT,
        operator TEXT,
        created_at TEXT DEFAULT CURRENT_TIMESTAMP
      );
      CREATE INDEX IF NOT EXISTS idx_audit_log_table ON audit_log(table_name);
      CREATE INDEX IF NOT EXISTS idx_audit_log_created ON audit_log(created_at);
    `,
    down: `
      DROP INDEX IF EXISTS idx_audit_log_table;
      DROP INDEX IF EXISTS idx_audit_log_created;
      DROP TABLE IF EXISTS audit_log;
    `
  }
];

// ============== 迁移操作 ==============
function getAppliedMigrations(db: Database.Database): Set<string> {
  const rows = db.prepare(
    `SELECT version FROM ${MIGRATIONS_TABLE} WHERE rolled_back_at IS NULL ORDER BY version`
  ).all() as { version: string }[];
  return new Set(rows.map(r => r.version));
}

function applyMigration(db: Database.Database, migration: Migration): void {
  const transaction = db.transaction(() => {
    // 执行 up SQL
    db.exec(migration.up);

    // 记录到 migrations 表
    db.prepare(
      `INSERT INTO ${MIGRATIONS_TABLE} (version, name) VALUES (?, ?)`
    ).run(migration.version, migration.name);
  });

  try {
    transaction();
    console.log(`  [UP] ${migration.version}: ${migration.name} - 已应用`);
  } catch (error: any) {
    if (error.message.includes('UNIQUE constraint failed')) {
      console.log(`  [SKIP] ${migration.version}: ${migration.name} - 已存在`);
    } else {
      throw error;
    }
  }
}

function rollbackMigration(db: Database.Database, migration: Migration): void {
  const transaction = db.transaction(() => {
    // 执行 down SQL
    db.exec(migration.down);

    // 标记为已回滚
    db.prepare(
      `UPDATE ${MIGRATIONS_TABLE} SET rolled_back_at = CURRENT_TIMESTAMP WHERE version = ?`
    ).run(migration.version);
  });

  try {
    transaction();
    console.log(`  [DOWN] ${migration.version}: ${migration.name} - 已回滚`);
  } catch (error: any) {
    console.error(`  [ERROR] ${migration.version}: ${migration.name} - 回滚失败: ${error.message}`);
    throw error;
  }
}

// ============== CLI 命令 ==============
function printHelp(): void {
  console.log(`
数据库迁移脚本 - v1.0

用法:
  npx ts-node scripts/migrate.ts <command>

命令:
  up           执行所有未应用的迁移
  down         回滚最后一次迁移
  status       查看迁移状态
  create <name> 创建新迁移文件（预留）

示例:
  npx ts-node scripts/migrate.ts up       # 执行迁移
  npx ts-node scripts/migrate.ts down     # 回滚
  npx ts-node scripts/migrate.ts status   # 查看状态
`);
}

function cmdUp(db: Database.Database): void {
  ensureMigrationsTable(db);
  const applied = getAppliedMigrations(db);

  const pending = MIGRATIONS.filter(m => !applied.has(m.version));

  if (pending.length === 0) {
    console.log('[INFO] 没有待执行的迁移');
    return;
  }

  console.log(`[INFO] 将执行 ${pending.length} 个迁移:`);
  for (const m of pending) {
    applyMigration(db, m);
  }
  console.log('[SUCCESS] 迁移完成');
}

function cmdDown(db: Database.Database): void {
  ensureMigrationsTable(db);
  const applied = getAppliedMigrations(db);

  // 找出最后一次应用的迁移
  const lastApplied = db.prepare(
    `SELECT version, name FROM ${MIGRATIONS_TABLE}
     WHERE rolled_back_at IS NULL
     ORDER BY version DESC LIMIT 1`
  ).get() as { version: string; name: string } | undefined;

  if (!lastApplied) {
    console.log('[INFO] 没有可回滚的迁移');
    return;
  }

  const migration = MIGRATIONS.find(m => m.version === lastApplied.version);
  if (!migration) {
    console.error(`[ERROR] 找不到迁移版本: ${lastApplied.version}`);
    return;
  }

  console.log(`[INFO] 回滚迁移: ${migration.version}: ${migration.name}`);
  rollbackMigration(db, migration);
  console.log('[SUCCESS] 回滚完成');
}

function cmdStatus(db: Database.Database): void {
  ensureMigrationsTable(db);
  const applied = getAppliedMigrations(db);

  console.log('');
  console.log('迁移状态:');
  console.log('─'.repeat(60));

  for (const m of MIGRATIONS) {
    const isApplied = applied.has(m.version);
    const status = isApplied ? '✓ 已应用' : '○ 待执行';
    console.log(`  ${status}  ${m.version}  ${m.name}`);
  }

  console.log('─'.repeat(60));
  const pendingCount = MIGRATIONS.length - applied.size;
  console.log(`总计: ${MIGRATIONS.length} 个迁移, ${applied.size} 已应用, ${pendingCount} 待执行`);
  console.log('');
}

// ============== 主函数 ==============
function main(): void {
  const args = process.argv.slice(2);
  const command = args[0] || 'help';

  if (command === 'help' || command === '--help') {
    printHelp();
    return;
  }

  const db = getDatabase();
  console.log(`[INFO] 连接到数据库: ${getDBPath()}`);

  try {
    switch (command) {
      case 'up':
        cmdUp(db);
        break;
      case 'down':
        cmdDown(db);
        break;
      case 'status':
        cmdStatus(db);
        break;
      case 'create':
        console.log('[INFO] create 命令预留，暂无实现');
        break;
      default:
        console.error(`[ERROR] 未知命令: ${command}`);
        printHelp();
        process.exit(1);
    }
  } finally {
    db.close();
  }
}

main();