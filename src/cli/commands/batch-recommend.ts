/**
 * CLI 命令: batch-recommend
 * 批量推荐
 * 用法: node cli.js batch-recommend --date YYYY-MM-DD [--json] [--csv]
 */

import chalk from 'chalk';
import { surgeryApplicationAdapter } from '../../adapters/his-surgery.adapter';
import { resourceAdapter } from '../../adapters/resource.adapter';
import { constraintGraphEngine } from '../../engine/constraint-graph';
import { backtrackingSolver } from '../../engine/backtracking-solver';
import { validateDateFormat, printDateFormatError } from '../../utils/cli-validation';

interface BatchRecommendOptions {
  date?: string;
  json?: boolean;
  csv?: boolean;
}

function showCommandHelp(): void {
  console.log(chalk.cyan(`
╔══════════════════════════════════════════════════════════════╗
║  batch-recommend - 批量推荐手术室                            ║
╠══════════════════════════════════════════════════════════════╣
║  用法: node cli.js batch-recommend [选项]                     ║
╠══════════════════════════════════════════════════════════════╣
║  选项:                                                       ║
║    --date YYYY-MM-DD    指定日期（默认今天）                  ║
║    --json               输出JSON格式                         ║
║    --csv                输出CSV格式                           ║
║    --help, -h           显示此帮助                            ║
╚══════════════════════════════════════════════════════════════╝
  `));
}

function parseArgs(): BatchRecommendOptions {
  const args = process.argv.slice(3); // [batch-recommend] + remaining args
  const options: BatchRecommendOptions = {};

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

function formatUrgency(level: number): string {
  return '★'.repeat(level) + '☆'.repeat(5 - level);
}

interface BatchResult {
  surgeryId: number;
  patientName: string;
  surgeryType: string;
  urgencyLevel: number;
  status: string;
  recommendedCount: number;
  topRecommendation: {
    roomName: string;
    date: string;
    startTime: string;
    endTime: string;
    waitMinutes: number;
    score: number;
    anesthetistName: string | null;
  } | null;
  allRecommendations: {
    roomName: string;
    date: string;
    startTime: string;
    endTime: string;
    waitMinutes: number;
    score: number;
    rank: number;
    anesthetistName: string | null;
  }[];
}

function generateBatchResults(surgeries: any[], _date: string): BatchResult[] {
  const results: BatchResult[] = [];
  const operatingRooms = resourceAdapter.getOperatingRooms();

  for (const surgery of surgeries) {
    // Build constraint graph for this surgery
    constraintGraphEngine.buildGraph([surgery], operatingRooms);

    // Get all feasible recommendations
    const recommendations = backtrackingSolver.findAllFeasibleSlots(surgery);

    // Get surgery type name
    const surgeryType = surgeryApplicationAdapter.getSurgeryType(surgery.surgeryTypeId);
    const surgeryTypeName = surgeryType?.name || `类型${surgery.surgeryTypeId}`;

    // Build top recommendation
    let topRecommendation: BatchResult['topRecommendation'] = null;
    if (recommendations.length > 0) {
      const top = recommendations[0];
      topRecommendation = {
        roomName: top.roomName,
        date: top.date,
        startTime: top.startTime,
        endTime: top.endTime,
        waitMinutes: top.waitMinutes,
        score: top.score,
        anesthetistName: top.anesthetistName || null,
      };
    }

    // Build all recommendations
    const allRecommendations = recommendations.map(r => ({
      roomName: r.roomName,
      date: r.date,
      startTime: r.startTime,
      endTime: r.endTime,
      waitMinutes: r.waitMinutes,
      score: r.score,
      rank: r.rank,
      anesthetistName: r.anesthetistName || null,
    }));

    results.push({
      surgeryId: surgery.id,
      patientName: surgery.patientName,
      surgeryType: surgeryTypeName,
      urgencyLevel: surgery.urgencyLevel,
      status: surgery.status,
      recommendedCount: recommendations.length,
      topRecommendation,
      allRecommendations,
    });
  }

  return results;
}

function printBatchResults(results: BatchResult[], date: string): void {
  console.log(chalk.cyan.bold(`\n═══════════════════════════════════════════════════════════════════`));
  console.log(chalk.cyan.bold(`  批量推荐结果 - ${date}`));
  console.log(chalk.cyan.bold(`═══════════════════════════════════════════════════════════════════`));

  if (results.length === 0) {
    console.log(chalk.yellow('\n  指定的日期没有待排手术申请\n'));
    return;
  }

  // Summary table
  console.log(chalk.white('\n  汇总表:\n'));
  console.log(
    chalk.bold('  ID'.padEnd(6)) +
    chalk.bold('患者'.padEnd(12)) +
    chalk.bold('手术类型'.padEnd(18)) +
    chalk.bold('紧急'.padEnd(8)) +
    chalk.bold('推荐数'.padEnd(10)) +
    chalk.bold('最优推荐').padEnd(20)
  );
  console.log(chalk.dim('  ' + '─'.repeat(80)));

  for (const r of results) {
    const topRec = r.topRecommendation
      ? `${r.topRecommendation.roomName} ${r.topRecommendation.date} ${r.topRecommendation.startTime}`
      : '无';

    console.log(
      `  ${String(r.surgeryId).padEnd(6)}` +
      `${r.patientName.substring(0, 10).padEnd(12)}` +
      `${r.surgeryType.substring(0, 16).padEnd(18)}` +
      `${formatUrgency(r.urgencyLevel).padEnd(8)}` +
      `${String(r.recommendedCount).padEnd(10)}` +
      chalk.green(topRec.substring(0, 36))
    );
  }

  console.log(chalk.dim('  ' + '─'.repeat(80)));
  console.log(chalk.dim(`  共 ${results.length} 条待排手术申请\n`));

  // Detailed recommendations
  console.log(chalk.white('\n  详细推荐:\n'));

  for (const r of results) {
    console.log(chalk.cyan.bold(`  ── 手术申请 #${r.surgeryId} (${r.patientName}) ──`));

    if (r.allRecommendations.length === 0) {
      console.log(chalk.yellow('    暂无可用推荐\n'));
      continue;
    }

    for (const rec of r.allRecommendations.slice(0, 5)) {
      const waitHours = Math.floor(rec.waitMinutes / 60);
      const waitMins = rec.waitMinutes % 60;
      const waitStr = waitHours > 0 ? `${waitHours}小时${waitMins}分钟` : `${waitMins}分钟`;

      console.log(
        `    ${chalk.green(`[${rec.rank}]`)} ${chalk.bold(rec.roomName)} ` +
        `${rec.date} ${rec.startTime}-${rec.endTime} ` +
        chalk.dim(`等待${waitStr} 评分${(rec.score * 100).toFixed(0)}分`)
      );
      if (rec.anesthetistName) {
        console.log(chalk.dim(`       麻醉师: ${rec.anesthetistName}`));
      }
    }
    console.log('');
  }
}

function printBatchJson(results: BatchResult[]): void {
  const output = results.map(r => ({
    surgeryId: r.surgeryId,
    patientName: r.patientName,
    surgeryType: r.surgeryType,
    urgencyLevel: r.urgencyLevel,
    status: r.status,
    recommendedCount: r.recommendedCount,
    topRecommendation: r.topRecommendation,
    recommendations: r.allRecommendations.slice(0, 10),
  }));
  console.log(JSON.stringify(output, null, 2));
}

function printBatchCsv(results: BatchResult[]): void {
  // Header for summary CSV
  const headers = [
    'surgeryId',
    'patientName',
    'surgeryType',
    'urgencyLevel',
    'status',
    'recommendedCount',
    'topRoom',
    'topDate',
    'topStartTime',
    'topEndTime',
    'topWaitMinutes',
    'topScore',
    'topAnesthetist',
  ];
  console.log(headers.join(','));

  for (const r of results) {
    const top = r.topRecommendation;
    const row = [
      r.surgeryId,
      `"${r.patientName}"`,
      `"${r.surgeryType}"`,
      r.urgencyLevel,
      r.status,
      r.recommendedCount,
      top ? `"${top.roomName}"` : '',
      top ? top.date : '',
      top ? top.startTime : '',
      top ? top.endTime : '',
      top ? top.waitMinutes : '',
      top ? top.score.toFixed(2) : '',
      top && top.anesthetistName ? `"${top.anesthetistName}"` : '',
    ];
    console.log(row.join(','));
  }
}

export default function batchRecommendCommand() {
  const options = parseArgs();

  // Default to today if no date provided
  const targetDate = options.date || new Date().toISOString().split('T')[0];

  // Validate date format
  if (!validateDateFormat(targetDate)) {
    printDateFormatError(targetDate, 'node cli.js batch-recommend [--date YYYY-MM-DD]');
    process.exit(1);
  }

  // Get all surgeries applied on or before the target date that are pending
  // (get all pending surgeries and filter by appliedAt date)
  const allSurgeries = surgeryApplicationAdapter.getSurgeryApplications({
    start: '2020-01-01',
    end: targetDate,
  });

  // Filter to only pending surgeries
  const pendingSurgeries = allSurgeries.filter(s => s.status === 'pending');

  if (pendingSurgeries.length === 0) {
    console.log(chalk.yellow(`\n没有找到日期 ${targetDate} 之前的待排手术申请\n`));
    process.exit(0);
  }

  console.log(chalk.dim(`\n正在为 ${pendingSurgeries.length} 条待排手术申请生成推荐...`));

  // Generate batch results
  const batchResults = generateBatchResults(pendingSurgeries, targetDate);

  // Output based on format option
  if (options.json) {
    printBatchJson(batchResults);
  } else if (options.csv) {
    printBatchCsv(batchResults);
  } else {
    printBatchResults(batchResults, targetDate);
  }
}
