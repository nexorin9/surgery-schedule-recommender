/**
 * 回溯搜索推荐引擎
 * 使用回溯算法找最优可用手术室+时间槽
 */

import {
  SurgeryApplication,
  SurgeryNode,
  RecommendedSlot,
  SearchResult,
  ConstraintViolation,
  TimeSlot,
} from '../models/types';

import { constraintGraphEngine } from './constraint-graph';
import { anesthetistQualificationAdapter } from '../adapters/anesthetist-qualification.adapter';
import { resourceAdapter } from '../adapters/resource.adapter';
import { logger } from '../utils/logger';

export interface SolverOptions {
  maxWaitDays?: number;        // 最大等待天数（默认3天）
  preferEarlySlots?: boolean;   // 是否优先早时间槽（默认true）
  loadBalancing?: boolean;      // 是否启用负载均衡（默认true）
  scoringWeights?: ScoringWeights; // 评分权重配置
}

export interface ScoringWeights {
  waitTimeWeight: number;       // 等待时间权重（默认0.4）
  utilizationWeight: number;   // 手术室利用率权重（默认0.25）
  loadWeight: number;           // 手术室负载权重（默认0.15）
  anesthetistLoadWeight: number; // 麻醉师负载权重（默认0.2）
}

export interface RankedSolution {
  solution: RecommendedSlot;
  waitMinutes: number;
  utilizationScore: number;
  loadScore: number;
  anesthetistLoadScore: number;
  totalScore: number;
}

/**
 * 回溯搜索推荐引擎
 * 使用约束图作为输入，通过回溯搜索找到最优的手术室+时间槽组合
 */
export class BacktrackingSolver {
  private options: Required<SolverOptions>;

  // 默认评分权重
  private static readonly DEFAULT_WEIGHTS: Required<ScoringWeights> = {
    waitTimeWeight: 0.4,
    utilizationWeight: 0.25,
    loadWeight: 0.15,
    anesthetistLoadWeight: 0.2,
  };

  constructor(options: SolverOptions = {}) {
    this.options = {
      maxWaitDays: options.maxWaitDays ?? 3,
      preferEarlySlots: options.preferEarlySlots ?? true,
      loadBalancing: options.loadBalancing ?? true,
      scoringWeights: options.scoringWeights
        ? { ...BacktrackingSolver.DEFAULT_WEIGHTS, ...options.scoringWeights }
        : BacktrackingSolver.DEFAULT_WEIGHTS,
    };
  }

  /**
   * 查找第一个可行解（广度优先）
   * @param surgeryApplication 手术申请
   * @returns 最优推荐槽位或undefined
   */
  findFirstFeasibleSlot(surgeryApplication: SurgeryApplication): RecommendedSlot | undefined {
    logger.debug(`[Solver] Finding first feasible slot for surgery ${surgeryApplication.id}`);
    const allSlots = this.findAllFeasibleSlots(surgeryApplication);
    if (allSlots.length === 0) {
      logger.info(`[Solver] No feasible slots found for surgery ${surgeryApplication.id}`);
      return undefined;
    }
    logger.info(`[Solver] Found ${allSlots.length} feasible slots for surgery ${surgeryApplication.id}, returning first`);
    return allSlots[0];
  }

  /**
   * 查找所有可行解
   * @param surgeryApplication 手术申请
   * @returns 所有可行解列表
   */
  findAllFeasibleSlots(surgeryApplication: SurgeryApplication): RecommendedSlot[] {
    logger.debug(`[Solver] Finding all feasible slots for surgery ${surgeryApplication.id}`);
    const graph = constraintGraphEngine.getGraph();
    const surgeryNode = graph.surgeryNodes.find(n => n.id === surgeryApplication.id);

    if (!surgeryNode) {
      logger.warn(`[Solver] Surgery node not found for surgery ${surgeryApplication.id}`);
      return [];
    }

    const searchResults = this.generateSearchResults(surgeryApplication, surgeryNode);
    const rankedSolutions = this.rankSolutions(searchResults);

    logger.info(`[Solver] Generated ${searchResults.length} search results, ranked to ${rankedSolutions.length} solutions`);

    const allSolutions: RecommendedSlot[] = [];
    for (const ranked of rankedSolutions) {
      allSolutions.push(ranked.solution);
    }

    return allSolutions;
  }

  /**
   * 生成搜索结果（内部使用）
   */
  private generateSearchResults(
    surgeryApplication: SurgeryApplication,
    surgeryNode: SurgeryNode
  ): SearchResult[] {
    const results: SearchResult[] = [];
    const surgeryType = surgeryNode.surgeryType;
    const duration = surgeryType.durationMinutes;

    for (const slot of surgeryNode.feasibleTimeSlots) {
      const waitMinutes = this.calculateWaitMinutes(surgeryApplication, slot);
      const utilizationScore = this.calculateUtilizationScore(slot.roomId, slot.date);
      this.calculateLoadScore(slot.roomId, slot.date, duration);
      const anesthetistId = this.selectAnesthetist(surgeryApplication, surgeryType.id, slot);
      const anesthetistLoadScore = this.calculateAnesthetistLoadScore(anesthetistId, slot.date);

      // 构建推荐槽位
      const recommendedSlot: RecommendedSlot = {
        rank: 0,
        roomId: slot.roomId,
        roomName: resourceAdapter.getOperatingRoomById(slot.roomId)?.name || `OR${slot.roomId}`,
        date: slot.date,
        startTime: slot.startTime,
        endTime: slot.endTime,
        anesthetistId,
        waitMinutes,
        score: 0,
        violations: [],
      };

      // 获取麻醉师名称
      if (recommendedSlot.anesthetistId) {
        const anesthetist = anesthetistQualificationAdapter.getAllAnesthetists()
          .find(a => a.id === recommendedSlot.anesthetistId);
        recommendedSlot.anesthetistName = anesthetist?.name;
      }

      // 检查约束违规
      recommendedSlot.violations = this.checkViolations(surgeryApplication, surgeryType, slot);

      results.push({
        solution: recommendedSlot,
        waitMinutes,
        utilizationScore,
        anesthetistLoadScore,
      });
    }

    return results;
  }

  /**
   * 对解决方案进行排序
   * @param solutions 搜索结果列表
   * @returns 排序后的解决方案
   */
  rankSolutions(solutions: SearchResult[]): RankedSolution[] {
    if (solutions.length === 0) {
      return [];
    }

    const weights = this.options.scoringWeights;

    // 计算各维度的最大最小值用于归一化
    const waitTimes = solutions.map(s => s.waitMinutes);
    const utilizations = solutions.map(s => s.utilizationScore);
    const anesthetistLoads = solutions.map(s => s.anesthetistLoadScore ?? 0);

    const minWait = Math.min(...waitTimes);
    const maxWait = Math.max(...waitTimes);
    const minUtil = Math.min(...utilizations);
    const maxUtil = Math.max(...utilizations);
    const minAnesthetistLoad = Math.min(...anesthetistLoads);
    const maxAnesthetistLoad = Math.max(...anesthetistLoads);

    const rankedSolutions: RankedSolution[] = solutions.map(s => {
      // 归一化等待时间（越短越好）
      const waitScore = maxWait === minWait ? 1 : 1 - (s.waitMinutes - minWait) / (maxWait - minWait);

      // 归一化利用率（中间最优，避免太空或太满）
      const utilNorm = maxUtil === minUtil ? 0.5 : (s.utilizationScore - minUtil) / (maxUtil - minUtil);
      const utilScore = 1 - Math.abs(0.5 - utilNorm); // 0.5为中心最优

      // 负载评分（手术室负载越低越好）
      const loadScore = 1 - s.utilizationScore;

      // 归一化麻醉师负载（越低越好）
      const anesthetistLoadScore = maxAnesthetistLoad === minAnesthetistLoad
        ? 1
        : 1 - ((s.anesthetistLoadScore ?? 0) - minAnesthetistLoad) / (maxAnesthetistLoad - minAnesthetistLoad);

      // 综合评分（使用可配置权重）
      const totalScore =
        waitScore * weights.waitTimeWeight +
        utilScore * weights.utilizationWeight +
        loadScore * weights.loadWeight +
        anesthetistLoadScore * weights.anesthetistLoadWeight;

      return {
        solution: s.solution,
        waitMinutes: s.waitMinutes,
        utilizationScore: s.utilizationScore,
        loadScore,
        anesthetistLoadScore,
        totalScore,
      };
    });

    // 按综合评分降序排列
    rankedSolutions.sort((a, b) => b.totalScore - a.totalScore);

    // 更新rank
    rankedSolutions.forEach((rs, index) => {
      rs.solution.rank = index + 1;
      rs.solution.score = Math.round(rs.totalScore * 100) / 100;
    });

    return rankedSolutions;
  }

  /**
   * 计算等待分钟数
   */
  private calculateWaitMinutes(surgery: SurgeryApplication, slot: TimeSlot): number {
    const appliedDate = new Date(surgery.appliedAt);
    const slotDate = new Date(slot.date);
    const diffTime = slotDate.getTime() - appliedDate.getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    return Math.max(0, diffDays) * 24 * 60; // 转换为分钟
  }

  /**
   * 计算手术室利用率评分
   */
  private calculateUtilizationScore(roomId: number, date: string): number {
    const schedules = resourceAdapter.getRoomScheduleForDate(roomId, date);
    const workMinutes = 10 * 60; // 08:00-18:00 = 10小时

    let usedMinutes = 0;
    for (const schedule of schedules) {
      const start = this.timeToMinutes(schedule.startTime);
      const end = this.timeToMinutes(schedule.endTime);
      usedMinutes += end - start;
    }

    return usedMinutes / workMinutes;
  }

  /**
   * 计算负载评分
   */
  private calculateLoadScore(roomId: number, date: string, durationMinutes: number): number {
    const utilization = this.calculateUtilizationScore(roomId, date);
    const projectedUtil = (utilization * 10 * 60 + durationMinutes) / (10 * 60);
    return Math.min(1, Math.max(0, projectedUtil));
  }

  /**
   * 计算麻醉师负载评分
   * @param anesthetistId 麻醉师ID
   * @param date 日期
   * @returns 麻醉师当前已安排的手术数量
   */
  private calculateAnesthetistLoadScore(anesthetistId: number | undefined, date: string): number {
    if (!anesthetistId) {
      return 0;
    }

    const graph = constraintGraphEngine.getGraph();
    let load = 0;
    for (const node of graph.surgeryNodes) {
      if (node.surgery.scheduledDate === date && node.surgery.anesthetistId === anesthetistId) {
        load++;
      }
    }
    return load;
  }

  /**
   * 选择麻醉师
   */
  private selectAnesthetist(
    surgery: SurgeryApplication,
    surgeryTypeId: number,
    slot: TimeSlot
  ): number | undefined {
    const qualifiedAnesthetists = anesthetistQualificationAdapter.getAnesthetistsForSurgeryType(surgeryTypeId);

    if (qualifiedAnesthetists.length === 0) {
      return undefined;
    }

    // 如果手术已指定麻醉师且有资质，直接返回
    if (surgery.anesthetistId) {
      const hasQualification = qualifiedAnesthetists.some(a => a.id === surgery.anesthetistId);
      if (hasQualification) {
        return surgery.anesthetistId;
      }
    }

    // 选择当日手术最少的麻醉师（负载均衡）
    const anesthetistLoads: { id: number; load: number }[] = [];
    for (const anesthetist of qualifiedAnesthetists) {
      if (anesthetist.status !== 'active') continue;

      // 计算该麻醉师在当日已安排的手术数
      const graph = constraintGraphEngine.getGraph();
      let load = 0;
      for (const node of graph.surgeryNodes) {
        if (node.surgery.scheduledDate === slot.date && node.surgery.anesthetistId === anesthetist.id) {
          load++;
        }
      }
      anesthetistLoads.push({ id: anesthetist.id, load });
    }

    if (anesthetistLoads.length === 0) {
      return undefined;
    }

    // 选择负载最低的
    anesthetistLoads.sort((a, b) => a.load - b.load);
    return anesthetistLoads[0].id;
  }

  /**
   * 检查约束违规
   */
  private checkViolations(
    surgery: SurgeryApplication,
    surgeryType: { id: number; requiredEquipment: string[] },
    slot: TimeSlot
  ): ConstraintViolation[] {
    const violations: ConstraintViolation[] = [];

    // 检查麻醉师资质
    const qualifiedAnesthetists = anesthetistQualificationAdapter.getAnesthetistsForSurgeryType(surgeryType.id);
    if (surgery.anesthetistId) {
      const hasQualification = qualifiedAnesthetists.some(a => a.id === surgery.anesthetistId);
      if (!hasQualification) {
        violations.push('ANESTHETIST_QUALIFICATION_MISMATCH');
      }
    }

    // 检查时间冲突（在手术室排程中检查）
    const schedules = resourceAdapter.getRoomScheduleForDate(slot.roomId, slot.date);
    const slotStart = this.timeToMinutes(slot.startTime);
    const slotEnd = this.timeToMinutes(slot.endTime);
    // surgeryDuration intentionally not used - time conflict check uses slot times directly

    for (const schedule of schedules) {
      const schedStart = this.timeToMinutes(schedule.startTime);
      const schedEnd = this.timeToMinutes(schedule.endTime);

      // 检查时间重叠
      if (slotStart < schedEnd && slotEnd > schedStart) {
        violations.push('TIME_CONFLICT');
        break;
      }
    }

    return violations;
  }

  /**
   * 将时间字符串转换为分钟数
   */
  private timeToMinutes(time: string): number {
    const [hours, minutes] = time.split(':').map(Number);
    return hours * 60 + minutes;
  }

  /**
   * 获取求解器选项
   */
  getOptions(): Readonly<Required<SolverOptions>> {
    return { ...this.options };
  }

  /**
   * 更新求解器选项
   */
  setOptions(options: Partial<SolverOptions>): void {
    this.options = {
      maxWaitDays: options.maxWaitDays ?? this.options.maxWaitDays,
      preferEarlySlots: options.preferEarlySlots ?? this.options.preferEarlySlots,
      loadBalancing: options.loadBalancing ?? this.options.loadBalancing,
      scoringWeights: options.scoringWeights
        ? { ...BacktrackingSolver.DEFAULT_WEIGHTS, ...options.scoringWeights }
        : this.options.scoringWeights,
    };
  }
}

// 导出单例
export const backtrackingSolver = new BacktrackingSolver();