/**
 * 推荐结果格式化器
 * 将推荐结果格式化为文本表格、甘特图ASCII等输出格式
 */

import {
  RecommendationResult,
  RecommendedSlot,
  FormatterOptions,
  GanttOptions,
  RecommendationSummary,
} from './types';

// ANSI颜色代码（用于CLI彩色输出）
const COLORS = {
  reset: '\x1b[0m',
  bright: '\x1b[1m',
  dim: '\x1b[2m',
  red: '\x1b[31m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  magenta: '\x1b[35m',
  cyan: '\x1b[36m',
  white: '\x1b[37m',
};

/**
 * 推荐结果格式化器
 */
export class RecommendationFormatter {
  private options: FormatterOptions;

  constructor(options: FormatterOptions = {}) {
    this.options = {
      showViolations: options.showViolations ?? false,
      showAnesthetist: options.showAnesthetist ?? true,
      showRank: options.showRank ?? true,
      colorize: options.colorize ?? true,
      tableFormat: options.tableFormat ?? 'bordered',
    };
  }

  /**
   * 格式化单个推荐结果
   * @param result 推荐结果
   * @param _options 备用选项（当前未使用）
   */
  formatRecommendation(result: RecommendationResult, _options?: FormatterOptions): string {
    const lines: string[] = [];

    // 头部信息
    lines.push(this.colorize(`${COLORS.bright}手术申请 #${result.surgeryId}${COLORS.reset}`, COLORS.cyan));
    lines.push(`  患者: ${result.patientName}`);
    lines.push(`  手术类型: ${result.surgeryType}`);
    lines.push(`  紧急程度: ${'★'.repeat(result.urgencyLevel)}${'☆'.repeat(5 - result.urgencyLevel)}`);

    if (result.recommendations.length === 0) {
      lines.push(this.colorize('  无可用推荐', COLORS.red));
      return lines.join('\n');
    }

    lines.push('');

    // 推荐槽位列表
    for (const slot of result.recommendations) {
      lines.push(this.formatSlot(slot, result.recommendations.length));
    }

    return lines.join('\n');
  }

  /**
   * 格式化单个推荐槽位
   */
  private formatSlot(slot: RecommendedSlot, _total: number): string {
    const lines: string[] = [];
    const rankPrefix = this.options.showRank ? `[${slot.rank}] ` : '';
    const scoreStr = `(${slot.score}分)`;

    lines.push(this.colorize(
      `  ${rankPrefix}手术室: ${slot.roomName} | 日期: ${slot.date} | 时间: ${slot.startTime}-${slot.endTime} ${scoreStr}`,
      COLORS.green
    ));
    lines.push(`    预计等待: ${Math.floor(slot.waitMinutes / 60)}小时${slot.waitMinutes % 60}分钟`);

    if (this.options.showAnesthetist && slot.anesthetistName) {
      lines.push(`    推荐麻醉师: ${slot.anesthetistName}`);
    }

    if (this.options.showViolations && slot.violations.length > 0) {
      lines.push(this.colorize(`    约束警告: ${slot.violations.join(', ')}`, COLORS.yellow));
    }

    return lines.join('\n');
  }

  /**
   * 格式化为表格字符串
   */
  formatTable(results: RecommendationResult[]): string {
    if (results.length === 0) {
      return '无推荐结果';
    }

    const headers = ['排名', '患者', '手术室', '日期', '时间', '等待'];
    const rows: string[][] = [];

    for (const result of results) {
      for (const slot of result.recommendations.slice(0, 3)) { // 最多显示前3个推荐
        rows.push([
          String(slot.rank),
          result.patientName.substring(0, 10),
          slot.roomName,
          slot.date,
          `${slot.startTime}-${slot.endTime}`,
          `${Math.floor(slot.waitMinutes / 60)}h${slot.waitMinutes % 60}m`,
        ]);
      }
    }

    return this.formatAsciiTable(headers, rows);
  }

  /**
   * 格式化为ASCII表格
   */
  private formatAsciiTable(headers: string[], rows: string[][]): string {
    const colWidths = headers.map((h, i) => {
      const maxData = rows.reduce((m, r) => Math.max(m, (r[i] || '').length), 0);
      return Math.max(h.length, maxData) + 2;
    });

    const headerRow = headers.map((h, i) => h.padEnd(colWidths[i])).join('|');
    const separator = colWidths.map(w => '-'.repeat(w)).join('+');

    const lines: string[] = [];
    lines.push(this.colorize(headerRow, COLORS.bright));
    lines.push(separator);

    for (const row of rows) {
      const dataRow = row.map((d, i) => (d || '').padEnd(colWidths[i])).join('|');
      lines.push(dataRow);
    }

    return lines.join('\n');
  }

  /**
   * 格式化为JSON
   */
  formatJson(results: RecommendationResult[]): string {
    return JSON.stringify(results, null, 2);
  }

  /**
   * 格式化为CSV
   */
  formatCsv(results: RecommendationResult[]): string {
    const headers = ['surgeryId', 'patientName', 'surgeryType', 'urgencyLevel',
      'rank', 'roomName', 'date', 'startTime', 'endTime', 'waitMinutes', 'score'];

    const rows: string[][] = [headers];

    for (const result of results) {
      for (const slot of result.recommendations) {
        rows.push([
          String(result.surgeryId),
          result.patientName,
          result.surgeryType,
          String(result.urgencyLevel),
          String(slot.rank),
          slot.roomName,
          slot.date,
          slot.startTime,
          slot.endTime,
          String(slot.waitMinutes),
          String(slot.score),
        ]);
      }
    }

    return rows.map(r => r.map(c => `"${c}"`).join(',')).join('\n');
  }

  /**
   * 格式化甘特图（日视图）
   */
  formatGanttDay(date: string, roomSchedules: Map<number, { roomName: string; slots: RecommendedSlot[] }>, options?: GanttOptions): string {
    const opts: Required<GanttOptions> = {
      startHour: options?.startHour ?? 8,
      endHour: options?.endHour ?? 18,
      slotHeight: options?.slotHeight ?? 20,
      showTime: options?.showTime ?? true,
      showLegend: options?.showLegend ?? true,
      date: date,
    };

    const lines: string[] = [];

    // 标题
    lines.push(this.colorize(`=== ${date} 手术室甘特图 ===`, COLORS.bright));
    lines.push('');

    // 时间刻度
    let timeHeader = '    ';
    for (let h = opts.startHour; h <= opts.endHour; h++) {
      timeHeader += `${String(h).padStart(2, '0')}:00 `.padEnd(8);
    }
    lines.push(this.colorize(timeHeader, COLORS.dim));
    lines.push('');

    // 手术室行
    for (const [, data] of roomSchedules) {
      const rowLabel = data.roomName.padEnd(10);
      let row = this.colorize(`${rowLabel} |`, COLORS.cyan);

      for (let h = opts.startHour; h < opts.endHour; h++) {
        const hourSlots = data.slots.filter(s => {
          const slotStart = parseInt(s.startTime.split(':')[0]);
          const slotEnd = parseInt(s.endTime.split(':')[0]);
          return h >= slotStart && h < slotEnd;
        });

        if (hourSlots.length > 0) {
          row += this.colorize('████', COLORS.green);
        } else {
          row += '░░░░';
        }
      }

      lines.push(row);
    }

    // 图例
    if (opts.showLegend) {
      lines.push('');
      lines.push(this.colorize('图例: ', COLORS.dim) +
        this.colorize('████ 已排', COLORS.green) + '  ' +
        this.colorize('░░░░ 空闲', COLORS.dim));
    }

    return lines.join('\n');
  }

  /**
   * 格式化甘特图（周视图）
   */
  formatGanttWeek(dates: string[], roomSchedules: Map<number, { roomName: string; slots: RecommendedSlot[] }>, options?: GanttOptions): string {
    const lines: string[] = [];

    lines.push(this.colorize('=== 周甘特图视图 ===', COLORS.bright));
    lines.push(`日期范围: ${dates[0]} ~ ${dates[dates.length - 1]}`);
    lines.push('');

    for (const date of dates) {
      lines.push(this.colorize(`--- ${date} ---`, COLORS.yellow));
      const daySchedule = new Map<number, { roomName: string; slots: RecommendedSlot[] }>();

      for (const [roomId, data] of roomSchedules) {
        const daySlots = data.slots.filter(s => s.date === date);
        daySchedule.set(roomId, { roomName: data.roomName, slots: daySlots });
      }

      lines.push(this.formatGanttDay(date, daySchedule, options));
      lines.push('');
    }

    return lines.join('\n');
  }

  /**
   * 生成统计摘要
   */
  generateSummary(results: RecommendationResult[]): RecommendationSummary {
    const summary: RecommendationSummary = {
      totalRequested: results.length,
      totalRecommended: 0,
      avgWaitMinutes: 0,
      urgencyDistribution: {},
      roomDistribution: {},
    };

    let totalWait = 0;

    for (const result of results) {
      if (result.recommendations.length > 0) {
        summary.totalRecommended++;
        totalWait += result.recommendations[0].waitMinutes;

        // 紧急程度分布
        summary.urgencyDistribution[result.urgencyLevel] =
          (summary.urgencyDistribution[result.urgencyLevel] || 0) + 1;

        // 手术室分布
        const roomName = result.recommendations[0].roomName;
        summary.roomDistribution[roomName] = (summary.roomDistribution[roomName] || 0) + 1;
      }
    }

    summary.avgWaitMinutes = summary.totalRecommended > 0
      ? Math.round(totalWait / summary.totalRecommended)
      : 0;

    return summary;
  }

  /**
   * 格式化统计摘要
   */
  formatSummary(summary: RecommendationSummary): string {
    const lines: string[] = [];

    lines.push(this.colorize('=== 推荐统计摘要 ===', COLORS.bright));
    lines.push(`总申请数: ${summary.totalRequested}`);
    lines.push(`成功推荐: ${summary.totalRecommended}`);
    lines.push(`平均等待: ${Math.floor(summary.avgWaitMinutes / 60)}小时${summary.avgWaitMinutes % 60}分钟`);
    lines.push('');

    lines.push(this.colorize('紧急程度分布:', COLORS.cyan));
    for (const [level, count] of Object.entries(summary.urgencyDistribution)) {
      lines.push(`  等级 ${level}: ${'★'.repeat(count)}${'☆'.repeat(summary.totalRecommended - count)} (${count})`);
    }

    lines.push('');
    lines.push(this.colorize('手术室分布:', COLORS.cyan));
    for (const [room, count] of Object.entries(summary.roomDistribution)) {
      lines.push(`  ${room}: ${count} 台`);
    }

    return lines.join('\n');
  }

  /**
   * 辅助方法：彩色输出
   */
  private colorize(text: string, color: string): string {
    if (!this.options.colorize) {
      return text;
    }
    return `${color}${text}${COLORS.reset}`;
  }

  /**
   * 更新格式化选项
   */
  setOptions(options: Partial<FormatterOptions>): void {
    this.options = { ...this.options, ...options };
  }
}

// 导出单例
export const formatter = new RecommendationFormatter();

/**
 * 快捷格式化函数
 */
export function formatRecommendationResult(result: RecommendationResult, options?: FormatterOptions): string {
  return formatter.formatRecommendation(result, options);
}

export function formatResultsAsTable(results: RecommendationResult[]): string {
  return formatter.formatTable(results);
}

export function formatResultsAsJson(results: RecommendationResult[]): string {
  return formatter.formatJson(results);
}

export function formatResultsAsCsv(results: RecommendationResult[]): string {
  return formatter.formatCsv(results);
}

export function formatGanttDayView(date: string, schedules: Map<number, { roomName: string; slots: RecommendedSlot[] }>, options?: GanttOptions): string {
  return formatter.formatGanttDay(date, schedules, options);
}

export function formatSummary(results: RecommendationResult[]): string {
  return formatter.formatSummary(formatter.generateSummary(results));
}