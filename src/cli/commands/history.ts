/**
 * CLI 命令: history
 * 查看推荐历史
 * 用法: node cli.js history [--surgery-id <id>] [--date YYYY-MM-DD] [--json]
 */

import chalk from 'chalk';
import { getDatabase } from '../../db/db';
import { validateDateFormat, printDateFormatError } from '../../utils/cli-validation';

interface HistoryOptions {
  surgeryId?: string;
  date?: string;
  json?: boolean;
  csv?: boolean;
}

interface HistoryRecord {
  id: number;
  surgeryId: number;
  patientName: string;
  surgeryType: string;
  roomId?: number;
  roomName?: string;
  recommendedTime?: string;
  anesthetistId?: number;
  anesthetistName?: string;
  waitMinutes?: number;
  score?: number;
  status: string;
  createdAt: string;
}

function showCommandHelp(): void {
  console.log(chalk.cyan(`
╔══════════════════════════════════════════════════════════════╗
║  history - 查看推荐历史                                      ║
╠══════════════════════════════════════════════════════════════╣
║  用法: node cli.js history [选项]                             ║
╠══════════════════════════════════════════════════════════════╣
║  选项:                                                       ║
║    --surgery-id <id>      按手术申请ID筛选                   ║
║    --date YYYY-MM-DD      按日期筛选                         ║
║    --json                输出JSON格式                        ║
║    --csv                输出CSV格式                         ║
║    --help, -h            显示此帮助                          ║
╚══════════════════════════════════════════════════════════════╝
  `));
}

function parseArgs(): HistoryOptions {
  const args = process.argv.slice(3); // [history] + remaining args
  const options: HistoryOptions = {};

  // Check for --help before parsing
  if (args.includes('--help') || args.includes('-h')) {
    showCommandHelp();
    process.exit(0);
  }

  for (let i = 0; i < args.length; i++) {
    switch (args[i]) {
      case '--surgery-id':
        options.surgeryId = args[++i];
        break;
      case '--date':
        options.date = args[++i];
        break;
      case '--json':
        options.json = true;
        break;
      case '--csv':
        options.csv = true;
        break;
    }
  }

  return options;
}

function queryHistory(options: HistoryOptions): HistoryRecord[] {
  const db = getDatabase();

  let query = `
    SELECT
      rh.id,
      rh.surgery_id as surgeryId,
      s.patient_name as patientName,
      st.name as surgeryType,
      rh.room_id as roomId,
      oroom.name as roomName,
      rh.recommended_time as recommendedTime,
      rh.anesthetist_id as anesthetistId,
      a.name as anesthetistName,
      rh.wait_minutes as waitMinutes,
      rh.score,
      rh.status,
      rh.created_at as createdAt
    FROM recommendation_history rh
    LEFT JOIN surgeries s ON rh.surgery_id = s.id
    LEFT JOIN surgery_types st ON s.surgery_type_id = st.id
    LEFT JOIN operating_rooms oroom ON rh.room_id = oroom.id
    LEFT JOIN anesthetists a ON rh.anesthetist_id = a.id
    WHERE 1=1
  `;

  const params: any[] = [];

  if (options.surgeryId) {
    const surgeryIdNum = parseInt(options.surgeryId, 10);
    if (isNaN(surgeryIdNum)) {
      console.error(chalk.red(`错误: 无效的手术申请ID: ${options.surgeryId}`));
      process.exit(1);
    }
    query += ` AND rh.surgery_id = ?`;
    params.push(surgeryIdNum);
  }

  if (options.date) {
    if (!validateDateFormat(options.date)) {
      printDateFormatError(options.date, 'node cli.js history [--date YYYY-MM-DD]');
      process.exit(1);
    }
    query += ` AND DATE(rh.created_at) = ?`;
    params.push(options.date);
  }

  query += ` ORDER BY rh.created_at DESC`;

  const stmt = db.prepare(query);
  const rows = stmt.all(...params) as any[];
  return rows as HistoryRecord[];
}

function printHistoryTable(records: HistoryRecord[]): void {
  if (records.length === 0) {
    console.log(chalk.yellow('\n  暂无推荐历史记录\n'));
    return;
  }

  console.log(chalk.cyan.bold('\n═══════════════════════════════════════════════════════════════'));
  console.log(chalk.cyan.bold(`  推荐历史记录 (共 ${records.length} 条)`));
  console.log(chalk.cyan.bold('═══════════════════════════════════════════════════════════════\n'));

  // Table header
  console.log(chalk.white(`${'ID'.padEnd(4)} ${'手术ID'.padEnd(6)} ${'患者'.padEnd(10)} ${'手术类型'.padEnd(14)} ${'推荐手术室'.padEnd(12)} ${'推荐时间'.padEnd(16)} ${'评分'.padEnd(6)} ${'状态'}`));
  console.log(chalk.dim('─'.repeat(90)));

  for (const record of records) {
    const roomName = record.roomName || '-';
    const recTime = record.recommendedTime || '-';
    const score = record.score !== undefined ? (record.score * 100).toFixed(0) + '分' : '-';
    const statusColor = record.status === 'accepted' ? chalk.green : record.status === 'rejected' ? chalk.red : chalk.yellow;
    const statusText = record.status === 'accepted' ? '已接受' : record.status === 'rejected' ? '已拒绝' : '推荐中';

    console.log(
      chalk.white(`${record.id.toString().padEnd(4)}`) +
      chalk.white(`${record.surgeryId.toString().padEnd(6)}`) +
      chalk.white(`${record.patientName.substring(0, 8).padEnd(10)}`) +
      chalk.white(`${record.surgeryType.substring(0, 12).padEnd(14)}`) +
      chalk.white(`${roomName.substring(0, 10).padEnd(12)}`) +
      chalk.white(`${recTime.substring(0, 14).padEnd(16)}`) +
      chalk.white(`${score.padEnd(6)}`) +
      statusColor(`${statusText}`)
    );
  }

  console.log(chalk.dim('\n─'.repeat(90)));
  console.log(chalk.dim('  使用 --json 参数查看完整详情\n'));
}

function printHistoryDetail(record: HistoryRecord): void {
  console.log(chalk.cyan.bold('\n╔═══════════════════════════════════════════════════════════════'));
  console.log(chalk.cyan.bold('║  推荐详情'));
  console.log(chalk.cyan.bold('╚═══════════════════════════════════════════════════════════════'));

  console.log(chalk.white(`  ${chalk.gray('记录ID:')} ${record.id}`));
  console.log(chalk.white(`  ${chalk.gray('手术申请ID:')} ${record.surgeryId}`));
  console.log(chalk.white(`  ${chalk.gray('患者姓名:')} ${record.patientName}`));
  console.log(chalk.white(`  ${chalk.gray('手术类型:')} ${record.surgeryType}`));

  if (record.roomName) {
    console.log(chalk.white(`  ${chalk.gray('推荐手术室:')} ${record.roomName}`));
  }
  if (record.recommendedTime) {
    console.log(chalk.white(`  ${chalk.gray('推荐时间:')} ${record.recommendedTime}`));
  }
  if (record.anesthetistName) {
    console.log(chalk.white(`  ${chalk.gray('推荐麻醉师:')} ${record.anesthetistName}`));
  }
  if (record.waitMinutes !== undefined) {
    const waitHours = Math.floor(record.waitMinutes / 60);
    const waitMins = record.waitMinutes % 60;
    const waitStr = waitHours > 0 ? `${waitHours}小时${waitMins}分钟` : `${waitMins}分钟`;
    console.log(chalk.white(`  ${chalk.gray('预计等待:')} ${waitStr}`));
  }
  if (record.score !== undefined) {
    console.log(chalk.white(`  ${chalk.gray('推荐评分:')} ${(record.score * 100).toFixed(0)}分`));
  }

  const statusText = record.status === 'accepted' ? '已接受' : record.status === 'rejected' ? '已拒绝' : '推荐中';
  const statusColor = record.status === 'accepted' ? chalk.green : record.status === 'rejected' ? chalk.red : chalk.yellow;
  console.log(statusColor(`  ${chalk.gray('状态:')} ${statusText}`));
  console.log(chalk.white(`  ${chalk.gray('推荐时间:')} ${record.createdAt}`));
  console.log('');
}

function printJson(records: HistoryRecord[]): void {
  const output = records.map(r => ({
    id: r.id,
    surgeryId: r.surgeryId,
    patientName: r.patientName,
    surgeryType: r.surgeryType,
    roomId: r.roomId,
    roomName: r.roomName,
    recommendedTime: r.recommendedTime,
    anesthetistId: r.anesthetistId,
    anesthetistName: r.anesthetistName,
    waitMinutes: r.waitMinutes,
    score: r.score !== undefined ? parseFloat(r.score.toFixed(4)) : undefined,
    status: r.status,
    createdAt: r.createdAt,
  }));
  console.log(JSON.stringify(output, null, 2));
}

function printCsv(records: HistoryRecord[]): void {
  const headers = ['id', 'surgeryId', 'patientName', 'surgeryType', 'roomId', 'roomName', 'recommendedTime', 'anesthetistId', 'anesthetistName', 'waitMinutes', 'score', 'status', 'createdAt'];
  console.log(headers.join(','));
  for (const r of records) {
    const row = [
      r.id,
      r.surgeryId,
      `"${r.patientName}"`,
      `"${r.surgeryType}"`,
      r.roomId || '',
      r.roomName ? `"${r.roomName}"` : '',
      r.recommendedTime || '',
      r.anesthetistId || '',
      r.anesthetistName ? `"${r.anesthetistName}"` : '',
      r.waitMinutes !== undefined ? r.waitMinutes : '',
      r.score !== undefined ? r.score.toFixed(4) : '',
      r.status,
      r.createdAt
    ];
    console.log(row.join(','));
  }
}

export default function historyCommand() {
  const options = parseArgs();

  // Validate date if provided
  if (options.date && !validateDateFormat(options.date)) {
    printDateFormatError(options.date, 'node cli.js history [--date YYYY-MM-DD]');
    process.exit(1);
  }

  // Query history
  const records = queryHistory(options);

  if (options.json) {
    printJson(records);
  } else if (options.csv) {
    printCsv(records);
  } else {
    printHistoryTable(records);

    // If filtered by surgeryId, show detail for first record
    if (options.surgeryId && records.length > 0) {
      printHistoryDetail(records[0]);
    }
  }
}
