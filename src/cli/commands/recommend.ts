/**
 * CLI 命令: recommend
 * 获取手术室推荐
 * 用法: node cli.js recommend <surgery-id> [--date YYYY-MM-DD] [--json] [--csv]
 */

import chalk from 'chalk';
import { surgeryApplicationAdapter } from '../../adapters/his-surgery.adapter';
import { resourceAdapter } from '../../adapters/resource.adapter';
import { constraintGraphEngine } from '../../engine/constraint-graph';
import { backtrackingSolver } from '../../engine/backtracking-solver';
import { RecommendationResult } from '../../models/types';
import { validateDateFormat, validateSurgeryId, printDateFormatError, printSurgeryIdError } from '../../utils/cli-validation';
import { getDatabase } from '../../db/db';

interface RecommendOptions {
  json?: boolean;
  csv?: boolean;
  date?: string;
}

function showCommandHelp(): void {
  console.log(chalk.cyan(`
╔══════════════════════════════════════════════════════════════╗
║  recommend - 获取手术室推荐                                   ║
╠══════════════════════════════════════════════════════════════╣
║  用法: node cli.js recommend <手术申请ID> [选项]              ║
╠══════════════════════════════════════════════════════════════╣
║  参数:                                                       ║
║    <手术申请ID>          必填，手术申请的数字ID              ║
╠══════════════════════════════════════════════════════════════╣
║  选项:                                                       ║
║    --date YYYY-MM-DD    指定日期筛选                         ║
║    --json               输出JSON格式                         ║
║    --csv                输出CSV格式                           ║
║    --help, -h           显示此帮助                            ║
╚══════════════════════════════════════════════════════════════╝
  `));
}

function parseArgs(): { surgeryId: string; options: RecommendOptions } {
  const args = process.argv.slice(3); // [recommend, <surgery-id>, ...options]
  const options: RecommendOptions = {};

  // Check for --help before parsing
  if (args.includes('--help') || args.includes('-h')) {
    showCommandHelp();
    process.exit(0);
  }

  if (args.length === 0) {
    console.error(chalk.red('错误: 缺少手术申请ID'));
    console.log(chalk.yellow('用法: node cli.js recommend <surgery-id> [--date YYYY-MM-DD] [--json] [--csv]'));
    process.exit(1);
  }

  const surgeryId = args[0];

  // Parse remaining args
  for (let i = 1; i < args.length; i++) {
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

  return { surgeryId, options };
}

function formatUrgency(level: number): string {
  return '★'.repeat(level) + '☆'.repeat(5 - level);
}

function printRecommendation(result: RecommendationResult): void {
  console.log(chalk.cyan.bold('\n═══════════════════════════════════════════════════════════════'));
  console.log(chalk.cyan.bold(`  手术申请 #${result.surgeryId} - 推荐结果`));
  console.log(chalk.cyan.bold('═══════════════════════════════════════════════════════════════'));

  console.log(chalk.white(`  患者: ${chalk.bold(result.patientName)}`));
  console.log(chalk.white(`  手术类型: ${result.surgeryType}`));
  console.log(chalk.white(`  紧急程度: ${formatUrgency(result.urgencyLevel)}`));

  if (result.recommendations.length === 0) {
    console.log(chalk.red('\n  ⚠ 暂无可用推荐'));
    console.log(chalk.yellow('  可能原因: 资源冲突、资质不匹配或手术室不可用\n'));
    return;
  }

  console.log(chalk.green('\n  ✓ 推荐手术室:\n'));

  for (const slot of result.recommendations.slice(0, 5)) { // Show top 5
    const waitHours = Math.floor(slot.waitMinutes / 60);
    const waitMins = slot.waitMinutes % 60;
    const waitStr = waitHours > 0 ? `${waitHours}小时${waitMins}分钟` : `${waitMins}分钟`;

    console.log(chalk.white(`  ${chalk.green(`[排名 ${slot.rank}]`)} ${chalk.bold(slot.roomName)}`));
    console.log(chalk.dim(`     日期: ${slot.date}  时间: ${slot.startTime}-${slot.endTime}`));
    console.log(chalk.dim(`     预计等待: ${waitStr}  评分: ${(slot.score * 100).toFixed(0)}分`));

    if (slot.anesthetistName) {
      console.log(chalk.dim(`     推荐麻醉师: ${slot.anesthetistName}`));
    }

    if (slot.violations && slot.violations.length > 0) {
      const violationLabels: Record<string, string> = {
        'EQUIPMENT_UNAVAILABLE': '器械不可用',
        'ANESTHETIST_QUALIFICATION_MISMATCH': '麻醉师资质不匹配',
        'ANESTHETIST_UNAVAILABLE': '麻醉师不可用',
        'TIME_CONFLICT': '时间冲突',
        'SURGEON_UNAVAILABLE': '医生不可用',
        'URGENCY_LEVEL_MISMATCH': '紧急程度不匹配',
      };
      const violationTexts = slot.violations.map(v => violationLabels[v] || v);
      console.log(chalk.yellow(`     ⚠ 约束警告: ${violationTexts.join(', ')}`));
    }

    console.log('');
  }

  console.log(chalk.dim('─'.repeat(64)));
  console.log(chalk.dim(`  共 ${result.recommendations.length} 个可行方案\n`));
}

function printJson(result: RecommendationResult): void {
  const output = {
    surgeryId: result.surgeryId,
    patientName: result.patientName,
    surgeryType: result.surgeryType,
    urgencyLevel: result.urgencyLevel,
    recommendations: result.recommendations.map(r => ({
      rank: r.rank,
      roomId: r.roomId,
      roomName: r.roomName,
      date: r.date,
      startTime: r.startTime,
      endTime: r.endTime,
      anesthetistId: r.anesthetistId,
      anesthetistName: r.anesthetistName,
      waitMinutes: r.waitMinutes,
      score: r.score,
      violations: r.violations,
    })),
  };
  console.log(JSON.stringify(output, null, 2));
}

function printCsv(result: RecommendationResult): void {
  const headers = ['rank', 'roomId', 'roomName', 'date', 'startTime', 'endTime', 'waitMinutes', 'score', 'anesthetistName'];
  console.log(headers.join(','));

  for (const slot of result.recommendations) {
    const row = [
      slot.rank,
      slot.roomId,
      `"${slot.roomName}"`,
      slot.date,
      slot.startTime,
      slot.endTime,
      slot.waitMinutes,
      slot.score.toFixed(2),
      `"${slot.anesthetistName || ''}"`,
    ];
    console.log(row.join(','));
  }
}

/**
 * 保存推荐结果到历史记录
 */
function saveRecommendationToHistory(
  surgeryId: number,
  recommendations: RecommendationResult['recommendations']
): void {
  try {
    const db = getDatabase();

    // 只保存前5个推荐结果
    const topRecommendations = recommendations.slice(0, 5);

    const insertStmt = db.prepare(`
      INSERT INTO recommendation_history
        (surgery_id, room_id, recommended_time, anesthetist_id, wait_minutes, score, status)
      VALUES (?, ?, ?, ?, ?, ?, 'recommended')
    `);

    const insertMany = db.transaction((recs: typeof topRecommendations) => {
      for (const rec of recs) {
        const recommendedTime = `${rec.date} ${rec.startTime}`;
        insertStmt.run(
          surgeryId,
          rec.roomId,
          recommendedTime,
          rec.anesthetistId || null,
          rec.waitMinutes,
          rec.score
        );
      }
    });

    insertMany(topRecommendations);
    console.log(chalk.dim(`  [历史] 已保存 ${topRecommendations.length} 条推荐记录`));
  } catch (error) {
    // 历史记录保存失败不影响主流程，只打印警告
    console.log(chalk.dim(`  [历史] 保存推荐记录失败: ${error}`));
  }
}

export default function recommendCommand() {
  const { surgeryId, options } = parseArgs();

  // Validate date if provided
  if (options.date && !validateDateFormat(options.date)) {
    printDateFormatError(options.date, 'node cli.js recommend <surgery-id> [--date YYYY-MM-DD]');
    process.exit(1);
  }

  // Validate and parse surgery ID
  const idValidation = validateSurgeryId(surgeryId);
  if (!idValidation.valid || !idValidation.id) {
    printSurgeryIdError(surgeryId, 'node cli.js recommend <surgery-id>');
    process.exit(1);
  }
  const surgeryIdNum = idValidation.id;

  // Load surgery application
  const surgery = surgeryApplicationAdapter.getSurgeryById(surgeryIdNum);
  if (!surgery) {
    console.error(chalk.red(`错误: 未找到手术申请 #${surgeryIdNum}`));
    process.exit(1);
  }

  // Show surgery info header
  console.log(chalk.dim(`\n加载手术申请 #${surgeryIdNum}...`));

  // Get all resources for building the constraint graph
  const operatingRooms = resourceAdapter.getOperatingRooms();

  // Build constraint graph
  constraintGraphEngine.buildGraph([surgery], operatingRooms);

  // Get recommendations using backtracking solver
  const recommendations = backtrackingSolver.findAllFeasibleSlots(surgery);

  // Build recommendation result
  const result: RecommendationResult = {
    surgeryId: surgery.id,
    surgeryType: surgery.surgeryTypeId.toString(),
    patientName: surgery.patientName,
    urgencyLevel: surgery.urgencyLevel,
    recommendations: recommendations,
  };

  // Try to get surgery type name from adapter
  const surgeryType = surgeryApplicationAdapter.getSurgeryType(surgery.surgeryTypeId);
  if (surgeryType) {
    result.surgeryType = surgeryType.name;
  }

  // 保存推荐到历史记录
  saveRecommendationToHistory(surgeryIdNum, result.recommendations);

  // Output based on format option
  if (options.json) {
    printJson(result);
  } else if (options.csv) {
    printCsv(result);
  } else {
    printRecommendation(result);
  }
}