/**
 * 约束图建模引擎
 * 将手术申请和资源约束建模为图结构（节点=手术申请/手术室，边=可行性）
 */

import {
  SurgeryApplication,
  SurgeryType,
  OperatingRoom,
  Anesthetist,
  ConstraintGraph,
  SurgeryNode,
  ORNode,
  ConstraintEdge,
  ConstraintViolation,
  TimeSlot,
} from '../models/types';

import { resourceAdapter } from '../adapters/resource.adapter';
import { anesthetistQualificationAdapter } from '../adapters/anesthetist-qualification.adapter';
import { surgeryApplicationAdapter } from '../adapters/his-surgery.adapter';
import { logger } from '../utils/logger';

export interface ConstraintGraphResources {
  surgeryApplications: SurgeryApplication[];
  surgeryTypes: Map<number, SurgeryType>;
  operatingRooms: OperatingRoom[];
  roomSchedules: Map<number, { startTime: string; endTime: string; surgeryId?: number }[]>;
  equipmentByRoom: Map<number, string[]>;
  anesthetists: Anesthetist[];
  anesthetistQualifications: Map<number, Anesthetist[]>;
}

export class ConstraintGraphEngine {
  private graph: ConstraintGraph;
  private resources: ConstraintGraphResources;
  private surgeryTypeCache: Map<number, SurgeryType>;

  constructor() {
    this.graph = {
      surgeryNodes: [],
      orNodes: [],
      edges: [],
    };
    this.resources = {
      surgeryApplications: [],
      surgeryTypes: new Map(),
      operatingRooms: [],
      roomSchedules: new Map(),
      equipmentByRoom: new Map(),
      anesthetists: [],
      anesthetistQualifications: new Map(),
    };
    this.surgeryTypeCache = new Map();
  }

  /**
   * 构建约束图
   * @param surgeryApplications 手术申请列表
   * @param operatingRooms 手术室列表
   */
  buildGraph(
    surgeryApplications: SurgeryApplication[],
    operatingRooms: OperatingRoom[]
  ): ConstraintGraph {
    logger.info(`[ConstraintGraph] Building graph with ${surgeryApplications.length} surgeries and ${operatingRooms.length} operating rooms`);

    // 初始化资源
    this.resources.surgeryApplications = surgeryApplications;
    this.resources.operatingRooms = operatingRooms;

    // 清空现有图
    this.graph = {
      surgeryNodes: [],
      orNodes: [],
      edges: [],
    };

    // 加载手术类型
    this.loadSurgeryTypes();

    // 加载手术室排班
    this.loadRoomSchedules();

    // 加载器械信息
    this.loadEquipmentByRoom();

    // 加载麻醉师资质
    this.loadAnesthetistQualifications();

    // 构建手术申请节点
    this.buildSurgeryNodes();

    // 构建手术室节点
    this.buildORNodes();

    // 构建约束边
    this.buildConstraintEdges();

    logger.info(`[ConstraintGraph] Graph built: ${this.graph.surgeryNodes.length} surgery nodes, ${this.graph.orNodes.length} OR nodes, ${this.graph.edges.length} constraint edges`);

    return this.graph;
  }

  /**
   * 加载手术类型到缓存
   */
  private loadSurgeryTypes(): void {
    this.surgeryTypeCache.clear();
    for (const surgery of this.resources.surgeryApplications) {
      if (!this.surgeryTypeCache.has(surgery.surgeryTypeId)) {
        const surgeryType = surgeryApplicationAdapter.getSurgeryType(surgery.surgeryTypeId);
        if (surgeryType) {
          this.surgeryTypeCache.set(surgery.surgeryTypeId, surgeryType);
        }
      }
    }
  }

  /**
   * 加载手术室排班信息
   */
  private loadRoomSchedules(): void {
    this.resources.roomSchedules.clear();
    for (const or of this.resources.operatingRooms) {
      // 获取未来7天的排班
      const schedules: { startTime: string; endTime: string; surgeryId?: number }[] = [];
      for (let d = 0; d < 7; d++) {
        const date = this.getFutureDate(d);
        const daySchedules = resourceAdapter.getRoomScheduleForDate(or.id, date);
        schedules.push(...daySchedules);
      }
      this.resources.roomSchedules.set(or.id, schedules);
    }
  }

  /**
   * 加载手术室器械信息
   */
  private loadEquipmentByRoom(): void {
    this.resources.equipmentByRoom.clear();
    for (const or of this.resources.operatingRooms) {
      const equipmentTypes = resourceAdapter.getOREquipmentTypes(or.id);
      this.resources.equipmentByRoom.set(or.id, equipmentTypes);
    }
  }

  /**
   * 加载麻醉师资质信息
   */
  private loadAnesthetistQualifications(): void {
    this.resources.anesthetists = anesthetistQualificationAdapter.getAllAnesthetists();
    this.resources.anesthetistQualifications.clear();

    // 按手术类型分组有资质的麻醉师
    for (const surgeryType of this.surgeryTypeCache.values()) {
      const qualifiedAnesthetists = anesthetistQualificationAdapter.getAnesthetistsForSurgeryType(surgeryType.id);
      this.resources.anesthetistQualifications.set(surgeryType.id, qualifiedAnesthetists);
    }
  }

  /**
   * 构建手术申请节点
   */
  private buildSurgeryNodes(): void {
    for (const surgery of this.resources.surgeryApplications) {
      const surgeryType = this.surgeryTypeCache.get(surgery.surgeryTypeId);
      if (!surgeryType) continue;

      // 计算可行的手术室
      const feasibleORs = this.findFeasibleORsForSurgery(surgery, surgeryType);

      // 计算可行的时间槽
      const feasibleTimeSlots: TimeSlot[] = [];
      for (const or of feasibleORs) {
        const slots = this.calculateTimeSlotsForOR(surgery, surgeryType, or);
        feasibleTimeSlots.push(...slots);
      }

      const surgeryNode: SurgeryNode = {
        id: surgery.id,
        surgery,
        surgeryType,
        feasibleORs,
        feasibleTimeSlots,
      };

      this.graph.surgeryNodes.push(surgeryNode);
    }
  }

  /**
   * 构建手术室节点
   */
  private buildORNodes(): void {
    for (const or of this.resources.operatingRooms) {
      const rawSchedules = this.resources.roomSchedules.get(or.id) || [];
      const equipmentDetails = resourceAdapter.getOREquipmentDetails(or.id);
      const availableEquipment = equipmentDetails.filter(e => e.availableQuantity > 0);

      // 将简化的排班数据转换为 RoomSchedule 类型
      const schedules: any[] = rawSchedules.map((s, idx) => ({
        id: idx + 1,
        roomId: or.id,
        surgeryId: s.surgeryId,
        date: s.startTime.split('T')[0] || new Date().toISOString().split('T')[0],
        startTime: s.startTime,
        endTime: s.endTime,
        status: 'scheduled' as const,
        createdAt: new Date().toISOString()
      }));

      const orNode: ORNode = {
        id: or.id,
        room: or,
        schedules,
        availableEquipment,
      };

      this.graph.orNodes.push(orNode);
    }
  }

  /**
   * 构建约束边（手术申请到手术室的可行性关系）
   */
  private buildConstraintEdges(): void {
    for (const surgeryNode of this.graph.surgeryNodes) {
      for (const or of this.resources.operatingRooms) {
        const violations = this.checkConstraints(surgeryNode.surgery, surgeryNode.surgeryType, or);

        if (violations.length > 0) {
          const edge: ConstraintEdge = {
            fromSurgeryId: surgeryNode.id,
            toORId: or.id,
            reason: violations,
          };
          this.graph.edges.push(edge);
        }
      }
    }
  }

  /**
   * 查找手术可行的手术室列表
   * @param surgeryId 手术申请ID
   * @returns 可行的手术室列表
   */
  getFeasibleORs(surgeryId: number): OperatingRoom[] {
    const node = this.graph.surgeryNodes.find(n => n.id === surgeryId);
    if (!node) return [];
    return node.feasibleORs;
  }

  /**
   * 获取某手术在某手术室某日的可行时间槽
   * @param surgeryId 手术申请ID
   * @param orId 手术室ID
   * @param date 日期（YYYY-MM-DD）
   * @returns 可行时间槽列表
   */
  getFeasibleTimeSlots(surgeryId: number, orId: number, date: string): TimeSlot[] {
    const node = this.graph.surgeryNodes.find(n => n.id === surgeryId);
    if (!node) return [];

    const or = this.resources.operatingRooms.find(r => r.id === orId);
    if (!or) return [];

    return this.calculateTimeSlotsForOR(node.surgery, node.surgeryType, or, date);
  }

  /**
   * 获取完整的约束图
   */
  getGraph(): ConstraintGraph {
    return this.graph;
  }

  /**
   * 查找可行的手术室
   */
  private findFeasibleORsForSurgery(
    surgery: SurgeryApplication,
    surgeryType: SurgeryType
  ): OperatingRoom[] {
    const feasibleORs: OperatingRoom[] = [];

    for (const or of this.resources.operatingRooms) {
      const violations = this.checkConstraints(surgery, surgeryType, or);
      if (violations.length === 0) {
        feasibleORs.push(or);
      }
    }

    return feasibleORs;
  }

  /**
   * 检查约束违规
   */
  private checkConstraints(
    surgery: SurgeryApplication,
    surgeryType: SurgeryType,
    or: OperatingRoom
  ): ConstraintViolation[] {
    const violations: ConstraintViolation[] = [];

    // 1. 检查器械可用性
    const orEquipment = this.resources.equipmentByRoom.get(or.id) || [];
    for (const required of surgeryType.requiredEquipment) {
      if (!orEquipment.includes(required)) {
        violations.push('EQUIPMENT_UNAVAILABLE');
        break;
      }
    }

    // 2. 检查麻醉师资质
    const qualifiedAnesthetists = this.resources.anesthetistQualifications.get(surgeryType.id) || [];
    if (qualifiedAnesthetists.length === 0) {
      violations.push('ANESTHETIST_QUALIFICATION_MISMATCH');
    }

    // 3. 检查麻醉师可用性（如果已指定麻醉师）
    if (surgery.anesthetistId) {
      const isAvailable = qualifiedAnesthetists.some(a => a.id === surgery.anesthetistId);
      if (!isAvailable) {
        violations.push('ANESTHETIST_UNAVAILABLE');
      }
    }

    // 4. 检查手术室是否在用
    const schedules = this.resources.roomSchedules.get(or.id) || [];
    const todaySchedules = schedules.filter(s => s.surgeryId !== undefined);
    if (todaySchedules.length > 0) {
      // 简单检查：手术室当日是否有排程（有则标记潜在冲突）
      // 实际的时间冲突在时间槽计算时处理
    }

    // 5. 检查紧急程度匹配（急诊手术需要特殊手术室）
    if (surgery.urgencyLevel === 1 && or.roomType === 'general') {
      // 急诊手术可以安排在普通手术室，但会降低评分
      // 这里只做警告，不作为硬约束
    }

    return violations;
  }

  /**
   * 计算手术室的时间槽
   */
  private calculateTimeSlotsForOR(
    surgery: SurgeryApplication,
    surgeryType: SurgeryType,
    or: OperatingRoom,
    targetDate?: string
  ): TimeSlot[] {
    const slots: TimeSlot[] = [];
    const duration = surgeryType.durationMinutes;
    const workHours = { start: '08:00', end: '18:00' };

    // 如果没有指定日期，生成未来7天的时间槽
    const dates = targetDate ? [targetDate] : [this.getFutureDate(0), this.getFutureDate(1), this.getFutureDate(2)];

    for (const date of dates) {
      const availableSlots = resourceAdapter.getAvailableTimeSlots(or.id, date, duration, workHours);

      for (const slot of availableSlots) {
        slots.push({
          date,
          startTime: slot.startTime,
          endTime: slot.endTime,
          roomId: or.id,
          isAvailable: true,
        });
      }
    }

    return slots;
  }

  /**
   * 获取未来指定天数的日期
   */
  private getFutureDate(daysAhead: number): string {
    const date = new Date();
    date.setDate(date.getDate() + daysAhead);
    return date.toISOString().split('T')[0];
  }

  /**
   * 获取某手术的所有约束违规信息
   * @param surgeryId 手术申请ID
   * @returns 约束违规列表
   */
  getConstraintViolations(surgeryId: number): ConstraintEdge[] {
    return this.graph.edges.filter(e => e.fromSurgeryId === surgeryId);
  }

  /**
   * 获取某手术室的当日排班
   * @param orId 手术室ID
   * @param date 日期
   * @returns 排班记录
   */
  getORSchedule(orId: number, date: string): { startTime: string; endTime: string; surgeryId?: number }[] {
    const schedules = this.resources.roomSchedules.get(orId) || [];
    return schedules.filter(s => s.startTime.startsWith(date));
  }
}

// 导出单例
export const constraintGraphEngine = new ConstraintGraphEngine();