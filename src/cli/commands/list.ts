/**
 * CLI 命令: list
 * 列出手术申请列表
 */

import chalk from 'chalk';
import { surgeryApplicationAdapter } from '../../adapters/his-surgery.adapter';
import { SurgeryApplication } from '../../models/types';
import { validateDateFormat, printDateFormatError } from '../../utils/cli-validation';

interface ListOptions {
  date?: string;
  status?: string;
  json?: boolean;
  csv?: boolean;
}

function showCommandHelp(): void {
  console.log(chalk.cyan(`
╔══════════════════════════════════════════════════════════════╗
║  list - 列出手术申请列表                                     ║
╠══════════════════════════════════════════════════════════════╣
║  用法: node cli.js list [选项]                               ║
╠══════════════════════════════════════════════════════════════╣
║  选项:                                                       ║
║    --date YYYY-MM-DD    指定日期筛选                         ║
║    --status <状态>      按状态筛选 (pending/scheduled/...)    ║
║    --json               输出JSON格式                         ║
║    --csv                输出CSV格式                          ║
║    --help, -h           显示此帮助                            ║
╚══════════════════════════════════════════════════════════════╝
  `));
}

function parseArgs(): ListOptions {
  const args = process.argv.slice(3); // [list] + remaining args
  const options: ListOptions = {};

  // Check for --help before parsing
  if (args.includes('--help') || args.includes('-h')) {
    showCommandHelp();
    process.exit(0);
  }

  for (let i = 0; i < args.length; i++) {
    switch (args[i]) {
      case '--date':
        options.date = args[++i];
        break;
      case '--status':
        options.status = args[++i];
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

function formatDate(dateStr: string): string {
  const date = new Date(dateStr);
  return date.toLocaleDateString('zh-CN');
}

function formatTime(dateStr: string): string {
  const date = new Date(dateStr);
  return date.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' });
}

function formatUrgency(level: number): string {
  return '★'.repeat(level) + '☆'.repeat(5 - level);
}

function formatStatus(status: string): string {
  const statusMap: Record<string, { text: string; color: string }> = {
    pending: { text: '待排', color: 'yellow' },
    recommended: { text: '已推荐', color: 'cyan' },
    scheduled: { text: '已安排', color: 'green' },
    in_progress: { text: '进行中', color: 'blue' },
    completed: { text: '已完成', color: 'dim' },
    cancelled: { text: '已取消', color: 'red' },
  };
  return statusMap[status]?.text || status;
}

function printTable(surgeries: SurgeryApplication[]): void {
  console.log(chalk.cyan.bold('\n手术申请列表'));
  console.log(chalk.dim('─'.repeat(100)));

  // Table header
  const headerFmt = chalk.bold;
  console.log(
    headerFmt('ID'.padEnd(6)) +
    headerFmt('患者'.padEnd(10)) +
    headerFmt('手术类型'.padEnd(20)) +
    headerFmt('科室/医生'.padEnd(12)) +
    headerFmt('紧急'.padEnd(8)) +
    headerFmt('状态'.padEnd(10)) +
    headerFmt('申请时间'.padEnd(20))
  );
  console.log(chalk.dim('─'.repeat(100)));

  // Table rows
  for (const s of surgeries) {
    const status = formatStatus(s.status);
    const statusColor = status === '待排' ? chalk.yellow :
                       status === '已安排' ? chalk.green : chalk.dim;

    console.log(
      String(s.id).padEnd(6) +
      s.patientName.substring(0, 8).padEnd(10) +
      String(s.surgeryTypeId).padEnd(20) +
      (s.surgeonName || '-').substring(0, 10).padEnd(12) +
      formatUrgency(s.urgencyLevel).padEnd(8) +
      statusColor(status).padEnd(10) +
      formatDate(s.appliedAt) + ' ' + formatTime(s.appliedAt).padEnd(20)
    );
  }

  console.log(chalk.dim('─'.repeat(100)));
  console.log(chalk.dim(`共 ${surgeries.length} 条记录\n`));
}

function printAsJson(surgeries: SurgeryApplication[]): void {
  const output = surgeries.map(s => ({
    id: s.id,
    patientName: s.patientName,
    surgeryTypeId: s.surgeryTypeId,
    surgeonName: s.surgeonName,
    urgencyLevel: s.urgencyLevel,
    status: s.status,
    appliedAt: s.appliedAt,
    scheduledDate: s.scheduledDate,
    scheduledTime: s.scheduledTime,
  }));
  console.log(JSON.stringify(output, null, 2));
}

function printAsCsv(surgeries: SurgeryApplication[]): void {
  const headers = ['ID', '患者', '手术类型ID', '医生', '紧急程度', '状态', '申请时间'];
  console.log(headers.join(','));

  for (const s of surgeries) {
    const row = [
      s.id,
      `"${s.patientName}"`,
      s.surgeryTypeId,
      `"${s.surgeonName || ''}"`,
      s.urgencyLevel,
      s.status,
      s.appliedAt,
    ];
    console.log(row.join(','));
  }
}

export default function listCommand() {
  const options = parseArgs();

  // Validate date format if provided
  if (options.date && !validateDateFormat(options.date)) {
    printDateFormatError(options.date, 'node cli.js list [--date YYYY-MM-DD]');
    process.exit(1);
  }

  let surgeries: SurgeryApplication[];

  if (options.date) {
    // Filter by date range (single date)
    surgeries = surgeryApplicationAdapter.getSurgeryApplications({
      start: options.date,
      end: options.date,
    });
  } else if (options.status) {
    surgeries = surgeryApplicationAdapter.getSurgeriesByStatus(options.status as SurgeryApplication['status']);
  } else {
    surgeries = surgeryApplicationAdapter.getSurgeryApplications();
  }

  if (surgeries.length === 0) {
    console.log(chalk.yellow('未找到手术申请记录'));
    return;
  }

  if (options.json) {
    printAsJson(surgeries);
  } else if (options.csv) {
    printAsCsv(surgeries);
  } else {
    printTable(surgeries);
  }
}
