/**
 * 示例数据生成脚本
 * 生成指定日期范围的手术申请数据，用于测试和演示
 *
 * 用法：
 *   npx ts-node scripts/generate-sample-data.ts --start 2026-05-01 --end 2026-05-07 --count 20
 *   npx ts-node scripts/generate-sample-data.ts --date 2026-05-06 --count 10
 */

import Database from 'better-sqlite3';
import * as path from 'path';
import * as fs from 'fs';
import * as readline from 'readline';

// 姓氏和名字（用于随机生成患者姓名）
const LAST_NAMES = ['王', '李', '张', '刘', '陈', '杨', '赵', '黄', '周', '吴', '徐', '孙', '胡', '朱', '高', '林', '何', '郭', '马', '罗'];
const FIRST_NAMES = ['伟', '芳', '娜', '敏', '静', '丽', '强', '磊', '军', '洋', '勇', '艳', '杰', '涛', '明', '超', '秀英', '桂英', '建华', '志强', '秀兰', '浩', '宇', '晨', '萱', '欣怡', '梓涵', '思远', '子轩', '语桐'];

// 手术类型 (从数据库查询)
interface SurgeryType {
  id: number;
  code: string;
  name: string;
  duration_minutes: number;
  required_equipment: string;
  complexity_level: number;
}

// 手术室 (从数据库查询)
interface OperatingRoom {
  id: number;
  code: string;
  name: string;
}

// 麻醉师 (从数据库查询)
interface Anesthetist {
  id: number;
  code: string;
  name: string;
  qualification_level: number;
  status: string;
}

// 医生 (模拟数据)
const SURGEONS = [
  { id: 101, name: '赵主任' },
  { id: 102, name: '钱主任' },
  { id: 103, name: '孙主任' },
  { id: 104, name: '周主任' },
  { id: 105, name: '吴主任' },
  { id: 106, name: '郑主任' },
  { id: 107, name: '王副主任' },
  { id: 108, name: '冯主任' },
  { id: 109, name: '陈副主任' },
  { id: 110, name: '林主任' },
  { id: 111, name: '蒋主任' },
  { id: 112, name: '唐主任' },
];

// 数据库路径
function getDBPath(): string {
  // 检查环境变量
  const envPath = process.env.DB_PATH;
  if (envPath) {
    return envPath;
  }
  // 默认路径：项目根目录/data/surgery.db
  const projectRoot = path.join(__dirname, '..');
  const dataDir = path.join(projectRoot, 'data');
  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
  }
  return path.join(dataDir, 'surgery.db');
}

/**
 * 连接数据库
 */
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

/**
 * 随机选择数组元素
 */
function randomChoice<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

/**
 * 随机生成患者姓名
 */
function generatePatientName(): string {
  return randomChoice(LAST_NAMES) + randomChoice(FIRST_NAMES);
}

/**
 * 随机生成患者ID
 */
function generatePatientId(): string {
  return `P${Math.floor(Math.random() * 90000) + 10000}`;
}

/**
 * 生成随机时间 (HH:MM 格式)
 */
function randomTime(startHour: number = 7, endHour: number = 17): string {
  const hour = Math.floor(Math.random() * (endHour - startHour)) + startHour;
  const minute = Math.floor(Math.random() * 4) * 15; // 0, 15, 30, 45
  return `${hour.toString().padStart(2, '0')}:${minute.toString().padStart(2, '0')}`;
}

/**
 * 解析命令行参数
 */
function parseArgs(): { startDate?: string; endDate?: string; date?: string; count: number } {
  const args = process.argv.slice(2);
  const result: { startDate?: string; endDate?: string; date?: string; count: number } = { count: 10 };

  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--start' && args[i + 1]) {
      result.startDate = args[i + 1];
      i++;
    } else if (args[i] === '--end' && args[i + 1]) {
      result.endDate = args[i + 1];
      i++;
    } else if (args[i] === '--date' && args[i + 1]) {
      result.date = args[i + 1];
      i++;
    } else if (args[i] === '--count' && args[i + 1]) {
      result.count = parseInt(args[i + 1], 10);
      i++;
    } else if (args[i] === '--help') {
      printHelp();
      process.exit(0);
    }
  }

  return result;
}

/**
 * 打印帮助信息
 */
function printHelp(): void {
  console.log(`
示例数据生成脚本

用法:
  npx ts-node scripts/generate-sample-data.ts [选项]

选项:
  --start YYYY-MM-DD    开始日期（日期范围模式）
  --end YYYY-MM-DD      结束日期（日期范围模式）
  --date YYYY-MM-DD     指定日期（单日模式，与 start/end 互斥）
  --count N             生成的手术申请数量（默认: 10）
  --help                显示此帮助信息

示例:
  # 生成 2026-05-01 到 2026-05-07 每天 10 条手术申请
  npx ts-node scripts/generate-sample-data.ts --start 2026-05-01 --end 2026-05-07 --count 10

  # 生成 2026-05-06 当天 20 条手术申请
  npx ts-node scripts/generate-sample-data.ts --date 2026-05-06 --count 20
`);
}

/**
 * 获取日期范围内的所有日期
 */
function getDateRange(startDate: string, endDate: string): string[] {
  const dates: string[] = [];
  const start = new Date(startDate);
  const end = new Date(endDate);

  if (start > end) {
    console.error('[ERROR] 开始日期不能晚于结束日期');
    process.exit(1);
  }

  const current = new Date(start);
  while (current <= end) {
    dates.push(current.toISOString().split('T')[0]);
    current.setDate(current.getDate() + 1);
  }

  return dates;
}

/**
 * 生成手术申请
 */
function generateSurgeryApplication(
  db: Database.Database,
  surgeryTypes: SurgeryType[],
  operatingRooms: OperatingRoom[],
  anesthetists: Anesthetist[],
  date: string,
  index: number
): string {
  const surgeryType = randomChoice(surgeryTypes);
  const surgeon = randomChoice(SURGEONS);

  // 查找有资质的麻醉师
  const qualifiedAnesthetists = anesthetists.filter(a => a.status === 'active');
  const anesthetist = qualifiedAnesthetists.length > 0 ? randomChoice(qualifiedAnesthetists) : null;

  // 随机选择紧急程度 (1-5, 1最高)
  const urgencyLevel = Math.floor(Math.random() * 5) + 1;

  // 生成 HIS 申请单号
  const hisApplicationId = `HIS${date.replace(/-/g, '')}${String(index + 1).padStart(3, '0')}`;

  // 随机生成申请时间（在手术日期之前几天）
  const appliedDaysAgo = Math.floor(Math.random() * 5) + 1;
  const appliedDate = new Date(date);
  appliedDate.setDate(appliedDate.getDate() - appliedDaysAgo);
  const appliedAt = appliedDate.toISOString().replace('T', ' ').substring(0, 19);

  // 随机生成年龄 (18-85)
  const age = Math.floor(Math.random() * 68) + 18;

  // 随机生成性别
  const gender = Math.random() > 0.5 ? 'M' : 'F';

  // 生成患者姓名
  const patientName = generatePatientName();
  const patientId = generatePatientId();

  // 随机选择状态（大部分是 pending）
  const statusRand = Math.random();
  let status = 'pending';
  if (statusRand > 0.9) {
    status = 'recommended';
  } else if (statusRand > 0.8) {
    status = 'scheduled';
  }

  // 备注
  const notesOptions = [
    '',
    '患者要求尽快安排',
    '家属强烈要求周末手术',
    '合并高血压，需心内科会诊',
    '糖尿病史，术前需控制血糖',
    '上次手术麻醉后有轻微恶心',
    '患者焦虑，需术前心理疏导',
    '',
    '',
    '',
  ];
  const notes = randomChoice(notesOptions);

  // 构建 INSERT 语句
  const sql = `
    INSERT INTO surgeries (
      his_application_id, patient_name, patient_id, gender, age,
      surgery_type_id, surgeon_id, surgeon_name, anesthetist_id,
      applied_at, scheduled_date, urgency_level, status, notes
    ) VALUES (
      '${hisApplicationId}',
      '${patientName}',
      '${patientId}',
      '${gender}',
      ${age},
      ${surgeryType.id},
      ${surgeon.id},
      '${surgeon.name}',
      ${anesthetist ? anesthetist.id : 'NULL'},
      '${appliedAt}',
      '${date}',
      ${urgencyLevel},
      '${status}',
      ${notes ? `'${notes}'` : 'NULL'}
    )
  `;

  return sql;
}

/**
 * 为主刀医生生成一些已排程的手术
 */
function generateRoomSchedules(
  db: Database.Database,
  surgeryTypes: SurgeryType[],
  operatingRooms: OperatingRoom[],
  date: string
): void {
  const insertStmt = db.prepare(`
    INSERT INTO room_schedules (room_id, surgery_id, surgery_type_id, date, start_time, end_time, status)
    VALUES (?, NULL, ?, ?, ?, ?, 'scheduled')
  `);

  // 每天为每个手术室生成 1-3 个已排程的手术
  for (const or of operatingRooms) {
    const scheduleCount = Math.floor(Math.random() * 3) + 1;
    const usedSlots: { start: string; end: string }[] = [];

    for (let i = 0; i < scheduleCount; i++) {
      const surgeryType = randomChoice(surgeryTypes);
      const duration = surgeryType.duration_minutes;

      // 随机选择开始时间，避免重叠
      let startTime = randomTime(7, 16);
      let endHour = parseInt(startTime.split(':')[0], 10);
      let endMinute = parseInt(startTime.split(':')[1], 10) + duration;

      if (endMinute >= 60) {
        endHour += Math.floor(endMinute / 60);
        endMinute = endMinute % 60;
      }
      const endTime = `${endHour.toString().padStart(2, '0')}:${endMinute.toString().padStart(2, '0')}`;

      // 简单的重叠检查
      let hasConflict = false;
      for (const slot of usedSlots) {
        const slotStart = parseInt(slot.start.replace(':', ''), 10);
        const slotEnd = parseInt(slot.end.replace(':', ''), 10);
        const newStart = parseInt(startTime.replace(':', ''), 10);
        const newEnd = parseInt(endTime.replace(':', ''), 10);

        if (!(newEnd <= slotStart || newStart >= slotEnd)) {
          hasConflict = true;
          break;
        }
      }

      if (!hasConflict) {
        try {
          insertStmt.run(or.id, surgeryType.id, date, startTime, endTime);
          usedSlots.push({ start: startTime, end: endTime });
        } catch (e) {
          // 忽略插入失败
        }
      }
    }
  }
}

/**
 * 主函数
 */
function main(): void {
  console.log('='.repeat(60));
  console.log('手术室排程推荐引擎 - 示例数据生成脚本');
  console.log('='.repeat(60));

  const args = parseArgs();

  // 连接数据库
  const db = getDatabase();
  console.log(`[INFO] 连接到数据库: ${getDBPath()}`);

  // 查询手术类型
  const surgeryTypes = db.prepare('SELECT * FROM surgery_types').all() as SurgeryType[];
  console.log(`[INFO] 找到 ${surgeryTypes.length} 种手术类型`);

  // 查询手术室
  const operatingRooms = db.prepare("SELECT * FROM operating_rooms WHERE status = 'active'").all() as OperatingRoom[];
  console.log(`[INFO] 找到 ${operatingRooms.length} 间活跃手术室`);

  // 查询麻醉师
  const anesthetists = db.prepare("SELECT * FROM anesthetists WHERE status = 'active'").all() as Anesthetist[];
  console.log(`[INFO] 找到 ${anesthetists.length} 名活跃麻醉师`);

  // 确定要生成的日期
  let dates: string[];
  if (args.date) {
    dates = [args.date];
  } else if (args.startDate && args.endDate) {
    dates = getDateRange(args.startDate, args.endDate);
  } else {
    // 默认今天
    dates = [new Date().toISOString().split('T')[0]];
  }

  console.log(`[INFO] 将为以下日期生成数据: ${dates.join(', ')}`);
  console.log(`[INFO] 每日期生成 ${args.count} 条手术申请`);
  console.log('');

  // 开始事务
  const transaction = db.transaction(() => {
    let totalSurgeries = 0;
    let totalSchedules = 0;

    for (const date of dates) {
      console.log(`[INFO] 生成 ${date} 的数据...`);

      // 检查该日期是否已有数据
      const existingCount = db.prepare(
        "SELECT COUNT(*) as count FROM surgeries WHERE scheduled_date = ?"
      ).get(date) as { count: number };

      if (existingCount.count > 0) {
        console.log(`  [WARN] ${date} 已有 ${existingCount.count} 条手术申请，跳过（可先删除现有数据）`);
        continue;
      }

      // 生成手术申请
      for (let i = 0; i < args.count; i++) {
        const sql = generateSurgeryApplication(
          db,
          surgeryTypes,
          operatingRooms,
          anesthetists,
          date,
          i
        );
        db.exec(sql);
        totalSurgeries++;
      }

      // 生成已排程的手术（用于测试冲突检测）
      generateRoomSchedules(db, surgeryTypes, operatingRooms, date);
      totalSchedules += Math.floor(Math.random() * 3) + 1;

      console.log(`  [OK] 生成了 ${args.count} 条手术申请`);
    }

    return { totalSurgeries, totalSchedules };
  });

  try {
    const result = transaction();
    console.log('');
    console.log('='.repeat(60));
    console.log('[SUCCESS] 示例数据生成完成!');
    console.log(`  手术申请: ${result.totalSurgeries} 条`);
    console.log(`  排程记录: ${result.totalSchedules} 条`);
    console.log('='.repeat(60));

    // 显示统计信息
    console.log('');
    console.log('数据库统计:');
    const stats = db.prepare(`
      SELECT
        (SELECT COUNT(*) FROM surgeries) as total_surgeries,
        (SELECT COUNT(*) FROM surgeries WHERE status = 'pending') as pending_surgeries,
        (SELECT COUNT(*) FROM room_schedules) as total_schedules
    `).get() as { total_surgeries: number; pending_surgeries: number; total_schedules: number };

    console.log(`  手术申请总数: ${stats.total_surgeries}`);
    console.log(`  待排申请数: ${stats.pending_surgeries}`);
    console.log(`  排程记录总数: ${stats.total_schedules}`);

  } catch (error) {
    console.error('[ERROR] 数据生成失败:', error);
    process.exit(1);
  } finally {
    db.close();
  }
}

// 运行
main();