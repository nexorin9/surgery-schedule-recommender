/**
 * CLI 命令: conflicts
 * 检测约束冲突
 * 用法: node cli.js conflicts <surgery-id> [--json]
 */

import chalk from 'chalk';
import { surgeryApplicationAdapter } from '../../adapters/his-surgery.adapter';
import { resourceAdapter } from '../../adapters/resource.adapter';
import { constraintGraphEngine } from '../../engine/constraint-graph';
import { ConstraintEdge, OperatingRoom } from '../../models/types';
import { validateSurgeryId, printSurgeryIdError } from '../../utils/cli-validation';

interface ConflictOptions {
  json?: boolean;
  csv?: boolean;
}

interface ConflictResult {
  surgeryId: number;
  patientName: string;
  surgeryType: string;
  hasConflicts: boolean;
  conflicts: ConflictDetail[];
}

interface ConflictDetail {
  roomId: number;
  roomName: string;
  violations: string[];
  violationDescriptions: string[];
}

function showCommandHelp(): void {
  console.log(chalk.cyan(`
╔══════════════════════════════════════════════════════════════╗
║  conflicts - 检测约束冲突                                    ║
╠══════════════════════════════════════════════════════════════╣
║  用法: node cli.js conflicts <手术申请ID> [选项]              ║
╠══════════════════════════════════════════════════════════════╣
║  参数:                                                       ║
║    <手术申请ID>          必填，手术申请的数字ID              ║
╠══════════════════════════════════════════════════════════════╣
║  选项:                                                       ║
║    --json               输出JSON格式                         ║
║    --csv                输出CSV格式                          ║
║    --help, -h           显示此帮助                            ║
╚══════════════════════════════════════════════════════════════╝
  `));
}

function parseArgs(): { surgeryId: string; options: ConflictOptions } {
  const args = process.argv.slice(3); // [conflicts, <surgery-id>, ...options] - skip 'node', 'cli.js', 'conflicts'

  // Check for --help before parsing
  if (args.includes('--help') || args.includes('-h')) {
    showCommandHelp();
    process.exit(0);
  }

  if (args.length === 0) {
    console.error(chalk.red('错误: 缺少手术申请ID'));
    console.log(chalk.yellow('用法: node cli.js conflicts <surgery-id> [--json]'));
    process.exit(1);
  }

  const surgeryId = args[0];
  const options: ConflictOptions = {};

  for (let i = 1; i < args.length; i++) {
    if (args[i] === '--json') {
      options.json = true;
    } else if (args[i] === '--csv') {
      options.csv = true;
    }
  }

  return { surgeryId, options };
}

function getViolationDescription(violation: string): string {
  const descriptions: Record<string, string> = {
    'EQUIPMENT_UNAVAILABLE': '手术室缺少所需器械设备',
    'ANESTHETIST_QUALIFICATION_MISMATCH': '无可用麻醉师具备该手术类型资质',
    'ANESTHETIST_UNAVAILABLE': '指定的麻醉师无资质或不可用',
    'TIME_CONFLICT': '手术室在建议时间已被占用',
    'SURGEON_UNAVAILABLE': '主刀医生在建议时间不可用',
    'URGENCY_LEVEL_MISMATCH': '手术室类型与紧急程度不匹配',
  };
  return descriptions[violation] || violation;
}

function getViolationAdvice(violation: string): string {
  const advice: Record<string, string> = {
    'EQUIPMENT_UNAVAILABLE': '建议：更换具备器械的手术室，或等待器械调配',
    'ANESTHETIST_QUALIFICATION_MISMATCH': '建议：联系医务科安排具备资质的麻醉师',
    'ANESTHETIST_UNAVAILABLE': '建议：更换麻醉师或调整手术时间',
    'TIME_CONFLICT': '建议：选择其他空闲时间槽',
    'SURGEON_UNAVAILABLE': '建议：与主刀医生确认时间或更换手术时间',
    'URGENCY_LEVEL_MISMATCH': '建议：急诊手术优先使用专用手术室',
  };
  return advice[violation] || '建议：人工核实情况';
}

function printConflicts(result: ConflictResult): void {
  console.log(chalk.cyan.bold('\n═══════════════════════════════════════════════════════════════'));
  console.log(chalk.cyan.bold(`  手术申请 #${result.surgeryId} - 冲突检测报告`));
  console.log(chalk.cyan.bold('═══════════════════════════════════════════════════════════════'));

  console.log(chalk.white(`  患者: ${chalk.bold(result.patientName)}`));
  console.log(chalk.white(`  手术类型: ${result.surgeryType}`));

  if (!result.hasConflicts) {
    console.log(chalk.green('\n  ✓ 未检测到约束冲突'));
    console.log(chalk.green('  该手术申请可正常排程\n'));
    return;
  }

  console.log(chalk.red(`\n  ⚠ 检测到 ${result.conflicts.length} 项约束冲突:\n`));

  for (const conflict of result.conflicts) {
    console.log(chalk.yellow.bold(`  ── 手术室: ${conflict.roomName} (ID: ${conflict.roomId})`));

    for (let i = 0; i < conflict.violations.length; i++) {
      const violation = conflict.violations[i];
      const description = conflict.violationDescriptions[i];

      console.log(chalk.red(`     ${i + 1}. ${description}`));
      console.log(chalk.dim(`        ${getViolationAdvice(violation)}`));
    }
    console.log('');
  }

  console.log(chalk.dim('─'.repeat(64)));
  console.log(chalk.dim(`  冲突总数: ${result.conflicts.reduce((sum, c) => sum + c.violations.length, 0)}\n`));
}

function printJson(result: ConflictResult): void {
  console.log(JSON.stringify(result, null, 2));
}

function printCsv(result: ConflictResult): void {
  if (result.conflicts.length === 0) {
    console.log('surgeryId,patientName,surgeryType,hasConflicts');
    console.log(`${result.surgeryId},"${result.patientName}","${result.surgeryType}",0`);
    return;
  }
  console.log('surgeryId,patientName,surgeryType,hasConflicts,roomId,roomName,violation');
  for (const conflict of result.conflicts) {
    for (const violation of conflict.violations) {
      const row = [
        result.surgeryId,
        `"${result.patientName}"`,
        `"${result.surgeryType}"`,
        '1',
        conflict.roomId,
        `"${conflict.roomName}"`,
        `"${violation}"`
      ];
      console.log(row.join(','));
    }
  }
}

export default function conflictsCommand() {
  const { surgeryId, options } = parseArgs();

  // Validate and parse surgery ID
  const idValidation = validateSurgeryId(surgeryId);
  if (!idValidation.valid || !idValidation.id) {
    printSurgeryIdError(surgeryId, 'node cli.js conflicts <surgery-id>');
    process.exit(1);
  }
  const surgeryIdNum = idValidation.id;

  // Load surgery application
  const surgery = surgeryApplicationAdapter.getSurgeryById(surgeryIdNum);
  if (!surgery) {
    console.error(chalk.red(`错误: 未找到手术申请 #${surgeryIdNum}`));
    process.exit(1);
  }

  // Get surgery type name
  const surgeryType = surgeryApplicationAdapter.getSurgeryType(surgery.surgeryTypeId);
  const surgeryTypeName = surgeryType?.name || `类型#${surgery.surgeryTypeId}`;

  console.log(chalk.dim(`\n正在检测手术申请 #${surgeryIdNum} 的约束冲突...`));

  // Get all resources for building the constraint graph
  const operatingRooms = resourceAdapter.getOperatingRooms();

  // Build constraint graph
  constraintGraphEngine.buildGraph([surgery], operatingRooms);

  // Get constraint violations (edges) for this surgery
  const edges: ConstraintEdge[] = constraintGraphEngine.getConstraintViolations(surgeryIdNum);

  // Build conflict details
  const conflicts: ConflictDetail[] = edges.map(edge => {
    const room = operatingRooms.find((r: OperatingRoom) => r.id === edge.toORId);
    return {
      roomId: edge.toORId,
      roomName: room?.name || `手术室#${edge.toORId}`,
      violations: edge.reason,
      violationDescriptions: edge.reason.map(getViolationDescription),
    };
  });

  const result: ConflictResult = {
    surgeryId: surgeryIdNum,
    patientName: surgery.patientName,
    surgeryType: surgeryTypeName,
    hasConflicts: conflicts.length > 0,
    conflicts,
  };

  // Output based on format option
  if (options.json) {
    printJson(result);
  } else if (options.csv) {
    printCsv(result);
  } else {
    printConflicts(result);
  }
}
