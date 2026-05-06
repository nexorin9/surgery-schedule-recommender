/**
 * 甘特图可视化生成器
 * 生成手术室排班的 ASCII 甘特图
 */

import { RecommendedSlot } from '../engine/types';

// ANSI 颜色代码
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

// 甘特图配置选项
export interface GanttConfig {
  startHour?: number;       // 工作日开始小时（默认8）
  endHour?: number;         // 工作日结束小时（默认18）
  showTime?: boolean;       // 是否显示时间刻度
  showLegend?: boolean;     // 是否显示图例
  colorize?: boolean;       // 是否使用颜色
  slotWidth?: number;       // 每个时间格的宽度
}

// 手术室甘特图数据结构
export interface ORganttSlot {
  roomId: number;
  roomName: string;
  date: string;
  startTime: string;
  endTime: string;
  status: 'scheduled' | 'recommended' | 'free';
  surgeryId?: number;
  patientName?: string;
  surgeryType?: string;
}

// 甘特图行数据
export interface GanttRow {
  roomId: number;
  roomName: string;
  slots: GanttSlot[];
}

// 单个甘特图格子
export interface GanttSlot {
  hour: number;
  isAvailable: boolean;
  isScheduled: boolean;
  isRecommended: boolean;
  surgeryId?: number;
  surgeryType?: string;
  patientName?: string;
  duration?: number; // 跨越的小时数
}

/**
 * 甘特图可视化生成器类
 */
export class GanttChart {
  private config: Required<GanttConfig>;

  constructor(config: GanttConfig = {}) {
    this.config = {
      startHour: config.startHour ?? 8,
      endHour: config.endHour ?? 18,
      showTime: config.showTime ?? true,
      showLegend: config.showLegend ?? true,
      colorize: config.colorize ?? true,
      slotWidth: config.slotWidth ?? 4,
    };
  }

  /**
   * 将 RecommendedSlot 转换为甘特图槽位
   */
  public slotsToGanttRows(
    slots: RecommendedSlot[],
    roomMap: Map<number, string>
  ): GanttRow[] {
    const rowMap = new Map<number, GanttRow>();

    // 按手术室分组
    for (const slot of slots) {
      if (!rowMap.has(slot.roomId)) {
        rowMap.set(slot.roomId, {
          roomId: slot.roomId,
          roomName: roomMap.get(slot.roomId) || `手术室${slot.roomId}`,
          slots: this.initHourSlots(),
        });
      }

      // 解析时间
      const startHour = parseInt(slot.startTime.split(':')[0]);
      const endHour = parseInt(slot.endTime.split(':')[0]);

      // 填充时间段
      for (let h = this.config.startHour; h < this.config.endHour; h++) {
        if (h >= startHour && h < endHour) {
          const ganttSlot = rowMap.get(slot.roomId)!.slots[h - this.config.startHour];
          ganttSlot.isScheduled = true;
          ganttSlot.surgeryId = slot.rank; // 借用 rank 作为标识
          ganttSlot.surgeryType = slot.roomName; // 借用 roomName 作为标识
        }
      }
    }

    return Array.from(rowMap.values());
  }

  /**
   * 从推荐结果生成甘特图数据
   */
  public fromRecommendations(
    recommendations: RecommendedSlot[],
    roomMap: Map<number, string>
  ): GanttRow[] {
    return this.slotsToGanttRows(recommendations, roomMap);
  }

  /**
   * 渲染日视图甘特图
   */
  public renderDayView(
    date: string,
    orSchedules: Map<number, { roomName: string; slots: RecommendedSlot[] }>
  ): string {
    const lines: string[] = [];

    // 标题
    lines.push(this.colorize(`╔════════════════════════════════════════════════════════╗`, COLORS.bright));
    lines.push(this.colorize(`║           ${date} 手术室排班甘特图              ║`, COLORS.bright));
    lines.push(this.colorize(`╚════════════════════════════════════════════════════════╝`, COLORS.bright));
    lines.push('');

    // 时间刻度
    if (this.config.showTime) {
      const timeHeader = this.renderTimeHeader();
      lines.push(timeHeader);
      lines.push('');
    }

    // 手术室行
    for (const [, data] of orSchedules) {
      const row = this.renderORRow(data.roomName, data.slots);
      lines.push(row);
    }

    // 图例
    if (this.config.showLegend) {
      lines.push('');
      lines.push(this.renderLegend());
    }

    return lines.join('\n');
  }

  /**
   * 渲染周视图甘特图
   */
  public renderWeekView(
    weekDates: string[],
    orSchedules: Map<number, { roomName: string; slots: RecommendedSlot[] }>
  ): string {
    const lines: string[] = [];

    // 标题
    lines.push(this.colorize(`╔══════════════════════════════════════════════════════════════╗`, COLORS.bright));
    lines.push(this.colorize(`║           ${weekDates[0]} ~ ${weekDates[weekDates.length - 1]} 周排班甘特图        ║`, COLORS.bright));
    lines.push(this.colorize(`╚══════════════════════════════════════════════════════════════╝`, COLORS.bright));
    lines.push('');

    // 每周日视图
    for (const date of weekDates) {
      lines.push(this.colorize(`━━━ ${date} ━━━`, COLORS.yellow));
      lines.push('');

      // 时间刻度
      if (this.config.showTime) {
        const timeHeader = this.renderTimeHeader();
        lines.push(timeHeader);
        lines.push('');
      }

      // 手术室行
      for (const [, data] of orSchedules) {
        // 过滤当日的slots
        const daySlots = data.slots.filter(s => s.date === date);
        const row = this.renderORRow(data.roomName, daySlots);
        lines.push(row);
      }

      lines.push('');
    }

    // 图例
    if (this.config.showLegend) {
      lines.push(this.renderLegend());
    }

    return lines.join('\n');
  }

  /**
   * 渲染单个手术室的甘特图行
   */
  private renderORRow(roomName: string, slots: RecommendedSlot[]): string {
    const rowLabel = roomName.padEnd(10);
    const label = this.colorize(`${rowLabel} │`, COLORS.cyan);
    let row = label;

    // 创建时间段映射
    const timeSlotMap = new Map<number, { type: 'scheduled' | 'recommended' | 'free'; info?: string }>();

    // 初始化所有小时为free
    for (let h = this.config.startHour; h < this.config.endHour; h++) {
      timeSlotMap.set(h, { type: 'free' });
    }

    // 填充已排手术
    for (const slot of slots) {
      const startHour = parseInt(slot.startTime.split(':')[0]);
      const endHour = parseInt(slot.endTime.split(':')[0]);
      const isRecommended = slot.rank === 0; // rank为0表示推荐槽位

      for (let h = startHour; h < endHour; h++) {
        timeSlotMap.set(h, {
          type: isRecommended ? 'recommended' : 'scheduled',
          info: `${slot.startTime}-${slot.endTime}`
        });
      }
    }

    // 生成甘特图条
    for (let h = this.config.startHour; h < this.config.endHour; h++) {
      const slotInfo = timeSlotMap.get(h)!;
      row += this.renderSlotBlock(slotInfo.type);
    }

    return row;
  }

  /**
   * 渲染单个时间块
   */
  private renderSlotBlock(type: 'scheduled' | 'recommended' | 'free'): string {
    const block = '█'.repeat(this.config.slotWidth);

    switch (type) {
      case 'scheduled':
        return this.colorize(block, COLORS.blue);  // 蓝色-已排
      case 'recommended':
        return this.colorize(block, COLORS.yellow); // 黄色-推荐
      case 'free':
      default:
        return this.colorize('░'.repeat(this.config.slotWidth), COLORS.dim); // 灰色-空闲
    }
  }

  /**
   * 渲染时间刻度表头
   */
  private renderTimeHeader(): string {
    let header = '              │';

    for (let h = this.config.startHour; h < this.config.endHour; h++) {
      const hourStr = `${String(h).padStart(2, '0')}:00`;
      header += hourStr.padEnd(this.config.slotWidth);
    }

    return this.colorize(header, COLORS.dim);
  }

  /**
   * 渲染图例
   */
  private renderLegend(): string {
    const legend = [
      this.colorize('图例:  ', COLORS.reset),
      this.colorize('████', COLORS.blue) + ' 已排手术  ',
      this.colorize('████', COLORS.yellow) + ' 推荐槽位  ',
      this.colorize('░░░░', COLORS.dim) + ' 空闲',
    ].join('');

    return legend;
  }

  /**
   * 初始化小时槽位数组
   */
  private initHourSlots(): GanttSlot[] {
    const slots: GanttSlot[] = [];
    for (let h = this.config.startHour; h < this.config.endHour; h++) {
      slots.push({
        hour: h,
        isAvailable: true,
        isScheduled: false,
        isRecommended: false,
      });
    }
    return slots;
  }

  /**
   * 彩色输出辅助
   */
  private colorize(text: string, color: string): string {
    if (!this.config.colorize) {
      return text;
    }
    return `${color}${text}${COLORS.reset}`;
  }

  /**
   * 更新配置
   */
  public setConfig(config: Partial<GanttConfig>): void {
    this.config = {
      startHour: config.startHour ?? this.config.startHour,
      endHour: config.endHour ?? this.config.endHour,
      showTime: config.showTime ?? this.config.showTime,
      showLegend: config.showLegend ?? this.config.showLegend,
      colorize: config.colorize ?? this.config.colorize,
      slotWidth: config.slotWidth ?? this.config.slotWidth,
    };
  }

  /**
   * 获取当前配置
   */
  public getConfig(): Required<GanttConfig> {
    return { ...this.config };
  }
}

// 导出单例和快捷函数
export const ganttChart = new GanttChart();

export function createGanttChart(config?: GanttConfig): GanttChart {
  return new GanttChart(config);
}

export function renderDayGantt(
  date: string,
  orSchedules: Map<number, { roomName: string; slots: RecommendedSlot[] }>,
  config?: GanttConfig
): string {
  const chart = new GanttChart(config);
  return chart.renderDayView(date, orSchedules);
}

export function renderWeekGantt(
  weekDates: string[],
  orSchedules: Map<number, { roomName: string; slots: RecommendedSlot[] }>,
  config?: GanttConfig
): string {
  const chart = new GanttChart(config);
  return chart.renderWeekView(weekDates, orSchedules);
}