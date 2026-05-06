/**
 * 推荐引擎类型定义
 * 对应 models/types.ts 中的核心类型进行引擎层面的扩展
 */

import {
  RecommendationResult,
  RecommendedSlot,
  SearchResult,
} from '../models/types';

// 重新导出核心类型，方便引擎内部使用
export { RecommendationResult, RecommendedSlot, SearchResult };

// RankedSolution 定义在 backtracking-solver.ts 中
export interface RankedSolution {
  solution: RecommendedSlot;
  waitMinutes: number;
  utilizationScore: number;
  loadScore: number;
  anesthetistLoadScore: number;
  totalScore: number;
}

// 评分权重配置
export interface ScoringWeights {
  waitTimeWeight: number;       // 等待时间权重（默认0.4）
  utilizationWeight: number;   // 手术室利用率权重（默认0.25）
  loadWeight: number;           // 手术室负载权重（默认0.15）
  anesthetistLoadWeight: number; // 麻醉师负载权重（默认0.2）
}

// 格式化输出选项
export interface FormatterOptions {
  showViolations?: boolean;       // 是否显示约束违规
  showAnesthetist?: boolean;      // 是否显示麻醉师信息
  showRank?: boolean;              // 是否显示排名
  colorize?: boolean;              // 是否使用颜色（CLI输出）
  tableFormat?: 'ascii' | 'bordered' | 'simple';  // 表格格式
}

// CLI输出格式
export interface CliOutputFormat {
  type: 'table' | 'json' | 'csv' | 'gantt';
  data: unknown;
}

// Gantt图渲染选项
export interface GanttOptions {
  startHour?: number;              // 工作日开始小时（默认8）
  endHour?: number;                // 工作日结束小时（默认18）
  slotHeight?: number;             // 每格高度（字符）
  showTime?: boolean;              // 是否显示时间刻度
  showLegend?: boolean;           // 是否显示图例
  date?: string;                  // 指定日期
}

// 统计摘要
export interface RecommendationSummary {
  totalRequested: number;
  totalRecommended: number;
  avgWaitMinutes: number;
  urgencyDistribution: Record<number, number>;
  roomDistribution: Record<string, number>;
}