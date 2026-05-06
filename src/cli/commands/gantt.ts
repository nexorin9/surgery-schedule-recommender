/**
 * CLI 命令: gantt
 * 甘特图视图
 * 命令: node cli.js gantt --date 2026-05-06 [--week] [--or <name>]
 */

import chalk from 'chalk';
import { resourceAdapter } from '../../adapters/resource.adapter';
import { surgeryApplicationAdapter } from '../../adapters/his-surgery.adapter';
import { GanttChart } from '../../visualization/gantt';
import { RecommendedSlot } from '../../engine/types';
import { validateDateFormat, printDateFormatError } from '../../utils/cli-validation';

interface GanttOptions {
  date?: string;
  week?: boolean;
  or?: string;
  json?: boolean;
  csv?: boolean;
}

function showCommandHelp(): void {
  console.log(chalk.cyan(`
╔══════════════════════════════════════════════════════════════╗
║  gantt - 甘特图视图                                          ║
╠══════════════════════════════════════════════════════════════╣
║  用法: node cli.js gantt [选项]                               ║
╠══════════════════════════════════════════════════════════════╣
║  选项:                                                       ║
║    --date YYYY-MM-DD    指定日期（默认今天）                  ║
║    --week               显示周视图                            ║
║    --or <名称>           指定手术室                            ║
║    --json               输出JSON格式                          ║
║    --csv                输出CSV格式                          ║
║    --help, -h           显示此帮助                            ║
╠══════════════════════════════════════════════════════════════╣
║  示例:                                                       ║
║    node cli.js gantt --date 2026-05-06        # 日视图        ║
║    node cli.js gantt --week 2026-05-01        # 周视图        ║
╚══════════════════════════════════════════════════════════════╝
  `));
}

function parseArgs(): GanttOptions {
  const args = process.argv.slice(3); // [gantt] + remaining args
  const options: GanttOptions = {};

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
      case '--week':
        options.week = true;
        // 检查下一个参数是否像日期（YYYY-MM-DD格式）
        if (i + 1 < args.length && /^\d{4}-\d{2}-\d{2}$/.test(args[i + 1])) {
          options.date = args[++i];
        }
        break;
      case '--or':
        options.or = args[++i];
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

/**
 * 将排班记录转换为甘特图使用的 RecommendedSlot 格式
 */
function convertScheduleToSlots(
  schedules: { startTime: string; endTime: string; surgeryId?: number }[],
  roomId: number,
  roomName: string,
  date: string,
  _surgeryMap: Map<number, any>
): RecommendedSlot[] {
  return schedules.map((schedule, idx) => {
    // rank > 0 means scheduled (not recommended), rank = 0 means recommended slot
    return {
      rank: schedule.surgeryId ? idx + 1 : 0, // scheduled surgeries get positive rank
      roomId,
      roomName,
      date,
      startTime: schedule.startTime,
      endTime: schedule.endTime,
      waitMinutes: 0,
      score: 0,
      violations: []
    };
  });
}

/**
 * 渲染单日甘特图
 */
function renderDayGantt(date: string, orName?: string): void {
  const rooms = resourceAdapter.getOperatingRooms();
  const filteredRooms = orName
    ? rooms.filter(r =>
        r.code.toLowerCase() === orName.toLowerCase() ||
        r.name.toLowerCase().includes(orName.toLowerCase())
      )
    : rooms;

  if (filteredRooms.length === 0) {
    console.log(chalk.yellow(`未找到手术室 "${orName}"`));
    return;
  }

  // Build surgery map for details
  const allSurgeries = surgeryApplicationAdapter.getSurgeryApplications();
  const surgeryMap = new Map<number, any>();
  allSurgeries.forEach(s => surgeryMap.set(s.id, s));

  // Build OR schedules map for GanttChart
  const orSchedules = new Map<number, { roomName: string; slots: RecommendedSlot[] }>();

  for (const room of filteredRooms) {
    const schedules = resourceAdapter.getRoomScheduleForDate(room.id, date);
    const slots = convertScheduleToSlots(schedules, room.id, room.name, date, surgeryMap);
    orSchedules.set(room.id, { roomName: room.name, slots });
  }

  // Create and render gantt chart
  const gantt = new GanttChart({
    startHour: 7,
    endHour: 20,
    showTime: true,
    showLegend: true,
    colorize: true,
    slotWidth: 3
  });

  console.log('\n' + gantt.renderDayView(date, orSchedules));
}

/**
 * 渲染周甘特图
 */
function renderWeekGantt(startDate: string, orName?: string): void {
  // 计算周的七天（使用本地日期避免时区问题）
  const [year, month, day] = startDate.split('-').map(Number);
  const dates: string[] = [];
  for (let i = 0; i < 7; i++) {
    const d = new Date(year, month - 1, day + i);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const dayStr = String(d.getDate()).padStart(2, '0');
    dates.push(`${y}-${m}-${dayStr}`);
  }

  const rooms = resourceAdapter.getOperatingRooms();
  const filteredRooms = orName
    ? rooms.filter(r =>
        r.code.toLowerCase() === orName.toLowerCase() ||
        r.name.toLowerCase().includes(orName.toLowerCase())
      )
    : rooms;

  if (filteredRooms.length === 0) {
    console.log(chalk.yellow(`未找到手术室 "${orName}"`));
    return;
  }

  // Build surgery map for details
  const allSurgeries = surgeryApplicationAdapter.getSurgeryApplications();
  const surgeryMap = new Map<number, any>();
  allSurgeries.forEach(s => surgeryMap.set(s.id, s));

  // Build OR schedules map for all days
  const orSchedules = new Map<number, { roomName: string; slots: RecommendedSlot[] }>();

  for (const room of filteredRooms) {
    const allSlots: RecommendedSlot[] = [];
    for (const date of dates) {
      const schedules = resourceAdapter.getRoomScheduleForDate(room.id, date);
      const slots = convertScheduleToSlots(schedules, room.id, room.name, date, surgeryMap);
      allSlots.push(...slots);
    }
    orSchedules.set(room.id, { roomName: room.name, slots: allSlots });
  }

  // Create and render gantt chart
  const gantt = new GanttChart({
    startHour: 7,
    endHour: 20,
    showTime: true,
    showLegend: true,
    colorize: true,
    slotWidth: 2
  });

  console.log('\n' + gantt.renderWeekView(dates, orSchedules));
}

export default function ganttCommand() {
  const options = parseArgs();

  // Get date (default to today)
  const date = options.date || new Date().toISOString().split('T')[0];

  // Validate date format
  if (!validateDateFormat(date)) {
    printDateFormatError(date, 'node cli.js gantt [--date YYYY-MM-DD]');
    return;
  }

  if (options.csv) {
    // CSV output
    const rooms = resourceAdapter.getOperatingRooms();
    const filteredRooms = options.or
      ? rooms.filter(r =>
          r.code.toLowerCase() === options.or!.toLowerCase() ||
          r.name.toLowerCase().includes(options.or!.toLowerCase())
        )
      : rooms;

    if (filteredRooms.length === 0) {
      console.log(chalk.yellow(`未找到手术室 "${options.or}"`));
      return;
    }

    // Build surgery map
    const allSurgeries = surgeryApplicationAdapter.getSurgeryApplications();
    const surgeryMap = new Map<number, any>();
    allSurgeries.forEach(s => surgeryMap.set(s.id, s));

    // Determine dates to output
    let dates: string[] = [date];
    if (options.week) {
      const [year, month, day] = date.split('-').map(Number);
      for (let i = 0; i < 7; i++) {
        const d = new Date(year, month - 1, day + i);
        const y = d.getFullYear();
        const m = String(d.getMonth() + 1).padStart(2, '0');
        const dayStr = String(d.getDate()).padStart(2, '0');
        dates[i] = `${y}-${m}-${dayStr}`;
      }
    }

    // CSV header
    console.log('roomCode,roomName,date,startTime,endTime,surgeryId,patientName,surgeryType,surgeonName,isScheduled');
    for (const room of filteredRooms) {
      for (const d of dates) {
        const schedules = resourceAdapter.getRoomScheduleForDate(room.id, d);
        for (const schedule of schedules) {
          const surgery = schedule.surgeryId ? surgeryMap.get(schedule.surgeryId) : null;
          const surgeryTypeName = surgery ? getSurgeryTypeName(surgery.surgeryTypeId) : '';
          const row = [
            room.code,
            `"${room.name}"`,
            d,
            schedule.startTime,
            schedule.endTime,
            schedule.surgeryId || '',
            surgery ? `"${surgery.patientName}"` : '',
            `"${surgeryTypeName}"`,
            surgery ? `"${surgery.surgeonName || ''}"` : '',
            schedule.surgeryId ? '1' : '0'
          ];
          console.log(row.join(','));
        }
      }
    }
    return;
  }

  if (options.week) {
    // 周视图
    renderWeekGantt(date, options.or);
  } else {
    // 日视图
    renderDayGantt(date, options.or);
  }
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