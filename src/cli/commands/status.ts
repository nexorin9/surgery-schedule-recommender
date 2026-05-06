/**
 * CLI 命令: status
 * 查看手术室状态
 * 命令: node cli.js status --or <or-name> --date 2026-05-06
 */

import chalk from 'chalk';
import { resourceAdapter } from '../../adapters/resource.adapter';
import { surgeryApplicationAdapter } from '../../adapters/his-surgery.adapter';
import { OperatingRoom } from '../../models/types';
import { validateDateFormat, printDateFormatError } from '../../utils/cli-validation';

interface StatusOptions {
  or?: string;
  date?: string;
  json?: boolean;
  csv?: boolean;
}

function showCommandHelp(): void {
  console.log(chalk.cyan(`
╔══════════════════════════════════════════════════════════════╗
║  status - 查看手术室状态                                     ║
╠══════════════════════════════════════════════════════════════╣
║  用法: node cli.js status [选项]                              ║
╠══════════════════════════════════════════════════════════════╣
║  选项:                                                       ║
║    --or <名称>           指定手术室代码或名称                  ║
║    --date YYYY-MM-DD    指定日期（默认今天）                  ║
║    --json               输出JSON格式                         ║
║    --csv                输出CSV格式                          ║
║    --help, -h           显示此帮助                            ║
╠══════════════════════════════════════════════════════════════╣
║  示例:                                                       ║
║    node cli.js status                       # 列出所有手术室  ║
║    node cli.js status --or OR01              # 查看OR01状态  ║
║    node cli.js status --or OR01 --date 2026-05-06            ║
╚══════════════════════════════════════════════════════════════╝
  `));
}

function parseArgs(): StatusOptions {
  const args = process.argv.slice(3); // [status] + remaining args
  const options: StatusOptions = {};

  // Check for --help before parsing
  if (args.includes('--help') || args.includes('-h')) {
    showCommandHelp();
    process.exit(0);
  }

  for (let i = 0; i < args.length; i++) {
    switch (args[i]) {
      case '--or':
        options.or = args[++i];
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

interface ScheduleEntry {
  startTime: string;
  endTime: string;
  surgeryId?: number;
  surgeryName?: string;
  patientName?: string;
  surgeonName?: string;
  duration: number;
  isScheduled: boolean;
}

function formatDuration(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  if (hours > 0) {
    return `${hours}h${mins > 0 ? `${mins}min` : ''}`;
  }
  return `${mins}min`;
}

function printRoomStatus(
  room: OperatingRoom,
  date: string,
  schedules: { startTime: string; endTime: string; surgeryId?: number }[],
  json?: boolean,
  csv?: boolean
): void {
  // Define work hours
  const workStart = '07:00';
  const workEnd = '20:00';

  // Get surgery details for this room on this date
  const surgeryIds = schedules
    .filter(s => s.surgeryId)
    .map(s => s.surgeryId!);

  const surgeriesMap = new Map<number, any>();
  if (surgeryIds.length > 0) {
    const allSurgeries = surgeryApplicationAdapter.getSurgeryApplications();
    allSurgeries
      .filter(s => surgeryIds.includes(s.id))
      .forEach(s => surgeriesMap.set(s.id, s));
  }

  // Build schedule entries
  // Any schedule entry means the time slot is occupied (whether or not surgery_id is set)
  const entries: ScheduleEntry[] = schedules.map(s => {
    const surgery = s.surgeryId ? surgeriesMap.get(s.surgeryId) : undefined;
    const startMinutes = timeToMinutes(s.startTime);
    const endMinutes = timeToMinutes(s.endTime);

    return {
      startTime: s.startTime,
      endTime: s.endTime,
      surgeryId: s.surgeryId,
      surgeryName: surgery ? getSurgeryTypeName(surgery.surgeryTypeId) : (s.surgeryId ? `类型${s.surgeryId}` : '已预约'),
      patientName: surgery?.patientName,
      surgeonName: surgery?.surgeonName,
      duration: endMinutes - startMinutes,
      isScheduled: !!surgery // True if there's an actual surgery linked
    };
  });

  // Sort by start time
  entries.sort((a, b) => timeToMinutes(a.startTime) - timeToMinutes(b.startTime));

  if (json) {
    const output = {
      room: {
        id: room.id,
        code: room.code,
        name: room.name,
        floor: room.floor,
        roomType: room.roomType
      },
      date: date,
      workHours: { start: workStart, end: workEnd },
      schedules: entries.map(e => ({
        startTime: e.startTime,
        endTime: e.endTime,
        duration: formatDuration(e.duration),
        isScheduled: e.isScheduled,
        surgeryId: e.surgeryId,
        surgeryName: e.surgeryName,
        patientName: e.patientName,
        surgeonName: e.surgeonName
      })),
      summary: {
        totalSlots: entries.length,
        scheduledCount: entries.filter(e => e.isScheduled).length,
        freeCount: entries.filter(e => !e.isScheduled).length
      }
    };
    console.log(JSON.stringify(output, null, 2));
    return;
  }

  if (csv) {
    // CSV output for room status
    const headers = ['startTime', 'endTime', 'duration', 'isScheduled', 'surgeryId', 'surgeryName', 'patientName', 'surgeonName'];
    console.log(headers.join(','));
    for (const e of entries) {
      const row = [
        e.startTime,
        e.endTime,
        formatDuration(e.duration),
        e.isScheduled ? '1' : '0',
        e.surgeryId || '',
        `"${e.surgeryName || ''}"`,
        `"${e.patientName || ''}"`,
        `"${e.surgeonName || ''}"`
      ];
      console.log(row.join(','));
    }
    return;
  }

  // Print header
  console.log(chalk.cyan.bold(`\n╔══════════════════════════════════════════════════════════════╗`));
  console.log(chalk.cyan.bold(`║`) + chalk.white.bold(`              手术室状态查询                               `.padEnd(56)) + chalk.cyan.bold(`║`));
  console.log(chalk.cyan.bold(`╠══════════════════════════════════════════════════════════════╣`));
  console.log(chalk.cyan.bold(`║`) + ` 手术室: ${room.name} (${room.code})`.padEnd(60) + chalk.cyan.bold(`║`));
  console.log(chalk.cyan.bold(`║`) + ` 楼层: ${room.floor || '-'}`.padEnd(60) + chalk.cyan.bold(`║`));
  console.log(chalk.cyan.bold(`║`) + ` 类型: ${room.roomType}`.padEnd(60) + chalk.cyan.bold(`║`));
  console.log(chalk.cyan.bold(`║`) + ` 日期: ${date}`.padEnd(60) + chalk.cyan.bold(`║`));
  console.log(chalk.cyan.bold(`║`) + ` 工作时间: ${workStart} - ${workEnd}`.padEnd(60) + chalk.cyan.bold(`║`));
  console.log(chalk.cyan.bold(`╚══════════════════════════════════════════════════════════════╝`));

  if (entries.length === 0) {
    console.log(chalk.yellow('\n 当日无排班记录'));
    console.log(chalk.green(' 全天均为可用时间'));
    return;
  }

  // Print timeline
  console.log(chalk.cyan.bold('\n 时间线:'));
  console.log(chalk.dim('─'.repeat(75)));

  // Header
  console.log(
    chalk.bold('时间'.padEnd(14)) +
    chalk.bold('时长'.padEnd(8)) +
    chalk.bold('状态'.padEnd(10)) +
    chalk.bold('患者'.padEnd(10)) +
    chalk.bold('手术类型'.padEnd(15)) +
    chalk.bold('医生'.padEnd(16))
  );
  console.log(chalk.dim('─'.repeat(75)));

  // Build timeline with gaps
  let currentTime = workStart;
  const workEndMinutes = timeToMinutes(workEnd);

  for (const entry of entries) {
    const entryStartMinutes = timeToMinutes(entry.startTime);

    // Print gap if any
    if (timeToMinutes(currentTime) < entryStartMinutes) {
      const gapDuration = entryStartMinutes - timeToMinutes(currentTime);
      console.log(
        chalk.green(`${currentTime} - ${entry.startTime}`.padEnd(14)) +
        chalk.green(formatDuration(gapDuration).padEnd(8)) +
        chalk.green('空闲'.padEnd(10)) +
        chalk.dim('-'.repeat(10).padEnd(10)) +
        chalk.dim('-'.repeat(15).padEnd(15)) +
        chalk.dim('-'.repeat(16).padEnd(16))
      );
    }

    // Print scheduled entry
    // Any schedule entry means the time slot is OCCUPIED, not free
    // Differentiate between actual surgeries (blue) and placeholder blocks (yellow)
    const statusColor = entry.isScheduled ? chalk.blue : chalk.yellow;
    const statusText = entry.isScheduled ? '已安排' : '已预约';

    console.log(
      statusColor(`${entry.startTime} - ${entry.endTime}`.padEnd(14)) +
      statusColor(formatDuration(entry.duration).padEnd(8)) +
      statusColor(statusText.padEnd(10)) +
      (entry.patientName ? entry.patientName.substring(0, 8).padEnd(10) : '-'.repeat(10).padEnd(10)) +
      (entry.surgeryName ? entry.surgeryName.substring(0, 7).padEnd(15) : '-'.repeat(15).padEnd(15)) +
      (entry.surgeonName ? entry.surgeonName.substring(0, 8).padEnd(16) : '-'.repeat(16).padEnd(16))
    );

    currentTime = entry.endTime;
  }

  // Print remaining free time
  const lastEndTime = entries.length > 0 ? entries[entries.length - 1].endTime : workStart;
  if (timeToMinutes(lastEndTime) < workEndMinutes) {
    const remainingMinutes = workEndMinutes - timeToMinutes(lastEndTime);
    console.log(
      chalk.green(`${lastEndTime} - ${workEnd}`.padEnd(14)) +
      chalk.green(formatDuration(remainingMinutes).padEnd(8)) +
      chalk.green('空闲'.padEnd(10)) +
      chalk.dim('-'.repeat(10).padEnd(10)) +
      chalk.dim('-'.repeat(15).padEnd(15)) +
      chalk.dim('-'.repeat(16).padEnd(16))
    );
  }

  console.log(chalk.dim('─'.repeat(75)));

  // Print summary
  const scheduledCount = entries.filter(e => e.isScheduled).length;
  const freeMinutes = workEndMinutes - entries.reduce((sum, e) => sum + e.duration, 0);
  const utilizationPercent = Math.round((entries.reduce((sum, e) => sum + e.duration, 0) / (workEndMinutes - timeToMinutes(workStart))) * 100);

  console.log(chalk.cyan.bold('\n 统计:'));
  console.log(`  已安排手术: ${chalk.blue(scheduledCount.toString())} 台`);
  console.log(`  当日利用率: ${utilizationPercent >= 80 ? chalk.red(`${utilizationPercent}%`) : utilizationPercent >= 50 ? chalk.yellow(`${utilizationPercent}%`) : chalk.green(`${utilizationPercent}%`)}`);
  console.log(`  剩余可用时间: ${chalk.green(formatDuration(Math.max(0, freeMinutes)))}`);
  console.log();
}

function timeToMinutes(time: string): number {
  const [hours, minutes] = time.split(':').map(Number);
  return hours * 60 + minutes;
}

function getSurgeryTypeName(surgeryTypeId: number): string {
  const surgeryTypes: Record<number, string> = {
    1: '阑尾切除术',
    2: '胆囊切除术',
    3: '疝气修补术',
    4: '甲状腺切除术',
    5: '胃切除术',
    6: '结肠切除术',
    7: '剖宫产术',
    8: '膝关节镜',
    9: '子宫切除术',
    10: '前列腺切除术'
  };
  return surgeryTypes[surgeryTypeId] || `类型${surgeryTypeId}`;
}

export default function statusCommand() {
  const options = parseArgs();

  // Get date (default to today)
  const date = options.date || new Date().toISOString().split('T')[0];

  // Validate date format
  if (!validateDateFormat(date)) {
    printDateFormatError(date, 'node cli.js status [--date YYYY-MM-DD]');
    return;
  }

  // If no OR specified, list all rooms
  if (!options.or) {
    const rooms = resourceAdapter.getOperatingRooms();
    if (rooms.length === 0) {
      console.log(chalk.yellow('未找到手术室记录'));
      return;
    }

    if (options.json) {
      const output = rooms.map(r => ({
        id: r.id,
        code: r.code,
        name: r.name,
        floor: r.floor,
        roomType: r.roomType
      }));
      console.log(JSON.stringify(output, null, 2));
      return;
    }

    if (options.csv) {
      const headers = ['id', 'code', 'name', 'floor', 'roomType'];
      console.log(headers.join(','));
      for (const r of rooms) {
        const row = [r.id, r.code, `"${r.name}"`, r.floor || '', `"${r.roomType}"`];
        console.log(row.join(','));
      }
      return;
    }

    console.log(chalk.cyan.bold('\n手术室列表:'));
    console.log(chalk.dim('─'.repeat(60)));
    for (const room of rooms) {
      console.log(
        chalk.blue(`${room.code}`.padEnd(8)) +
        chalk.white(`${room.name}`.padEnd(15)) +
        chalk.dim(`楼层: ${room.floor || '-'}`) +
        chalk.dim(` | 类型: ${room.roomType}`)
      );
    }
    console.log(chalk.dim('─'.repeat(60)));
    console.log(chalk.yellow('\n请使用 --or <手术室代码或名称> 指定手术室'));
    console.log(chalk.dim('例如: node cli.js status --or OR01 --date 2026-05-06\n'));
    return;
  }

  // Find the operating room by code or name
  let room = resourceAdapter.getOperatingRoomByCode(options.or);

  if (!room) {
    // Try to find by name
    const rooms = resourceAdapter.getOperatingRooms();
    room = rooms.find(r =>
      r.name.toLowerCase().includes(options.or!.toLowerCase()) ||
      r.code.toLowerCase() === options.or!.toLowerCase()
    );
  }

  if (!room) {
    console.log(chalk.red(`错误: 未找到手术室 "${options.or}"`));
    return;
  }

  // Get schedule for this room on this date
  const schedules = resourceAdapter.getRoomScheduleForDate(room.id, date);

  // Print room status
  printRoomStatus(room, date, schedules, options.json, options.csv);
}