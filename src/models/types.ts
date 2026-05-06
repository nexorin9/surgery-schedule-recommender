/**
 * 手术室排程推荐引擎 - 数据模型定义
 */

// 手术类型
export interface SurgeryType {
  id: number;
  code: string;
  name: string;
  durationMinutes: number;
  requiredEquipment: string[]; // JSON 数组解析后的结果
  complexityLevel: number;
  createdAt: string;
}

// 手术室
export interface OperatingRoom {
  id: number;
  code: string;
  name: string;
  floor?: string;
  roomType: 'general' | 'laminar' | 'cardiac' | 'neuro';
  equipment: string[]; // JSON 数组
  status: 'active' | 'maintenance' | 'inactive';
  createdAt: string;
}

// 麻醉师
export interface Anesthetist {
  id: number;
  code: string;
  name: string;
  title?: 'attending' | 'associate' | 'resident';
  qualificationLevel: number;
  status: 'active' | 'off_duty' | 'on_leave';
  createdAt: string;
}

// 医生资质
export interface DoctorQualification {
  id: number;
  doctorId: number;
  doctorType: 'anesthetist' | 'surgeon';
  surgeryTypeId: number;
  qualificationLevel: number;
  certifiedAt?: string;
  expiresAt?: string;
}

// 器械
export interface Equipment {
  id: number;
  code: string;
  name: string;
  equipmentType: string;
  quantity: number;
  availableQuantity: number;
  status: 'active' | 'under_maintenance' | 'retired';
  location?: string;
  createdAt: string;
}

// 手术申请（来自HIS）
export interface SurgeryApplication {
  id: number;
  hisApplicationId: string;
  patientName: string;
  patientId?: string;
  gender?: 'M' | 'F';
  age?: number;
  surgeryTypeId: number;
  surgeonId?: number;
  surgeonName?: string;
  anesthetistId?: number;
  appliedAt: string;
  scheduledDate?: string;
  scheduledTime?: string;
  urgencyLevel: number; // 1-5, 1最高
  status: 'pending' | 'recommended' | 'scheduled' | 'in_progress' | 'completed' | 'cancelled';
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

// 手术室排班
export interface RoomSchedule {
  id: number;
  roomId: number;
  surgeryId?: number;
  surgeryTypeId?: number;
  date: string;
  startTime: string; // HH:MM
  endTime: string; // HH:MM
  status: 'scheduled' | 'in_progress' | 'completed' | 'cancelled';
  createdAt: string;
}

// 器械分配
export interface RoomEquipment {
  id: number;
  roomId: number;
  equipmentId: number;
  quantity: number;
}

// 推荐历史
export interface RecommendationHistory {
  id: number;
  surgeryId: number;
  roomId?: number;
  recommendedTime?: string;
  anesthetistId?: number;
  waitMinutes?: number;
  score?: number;
  status: 'recommended' | 'accepted' | 'rejected';
  createdAt: string;
}

// ========== 约束图建模 ==========

// 图节点：手术申请
export interface SurgeryNode {
  id: number;
  surgery: SurgeryApplication;
  surgeryType: SurgeryType;
  feasibleORs: OperatingRoom[]; // 可行的手术室
  feasibleTimeSlots: TimeSlot[]; // 可行的时间槽
}

// 图节点：手术室
export interface ORNode {
  id: number;
  room: OperatingRoom;
  schedules: RoomSchedule[]; // 当日排班
  availableEquipment: Equipment[];
}

// 时间槽
export interface TimeSlot {
  date: string;
  startTime: string; // HH:MM
  endTime: string; // HH:MM
  roomId: number;
  isAvailable: boolean;
}

// 约束边
export interface ConstraintEdge {
  fromSurgeryId: number;
  toORId: number;
  reason: ConstraintViolation[];
}

export type ConstraintViolation =
  | 'EQUIPMENT_UNAVAILABLE'
  | 'ANESTHETIST_QUALIFICATION_MISMATCH'
  | 'ANESTHETIST_UNAVAILABLE'
  | 'TIME_CONFLICT'
  | 'SURGEON_UNAVAILABLE'
  | 'URGENCY_LEVEL_MISMATCH';

// 约束图
export interface ConstraintGraph {
  surgeryNodes: SurgeryNode[];
  orNodes: ORNode[];
  edges: ConstraintEdge[];
}

// ========== 推荐引擎类型 ==========

// 推荐结果
export interface RecommendationResult {
  surgeryId: number;
  surgeryType: string;
  patientName: string;
  urgencyLevel: number;
  recommendations: RecommendedSlot[];
}

export interface RecommendedSlot {
  rank: number;
  roomId: number;
  roomName: string;
  date: string;
  startTime: string;
  endTime: string;
  anesthetistId?: number;
  anesthetistName?: string;
  waitMinutes: number;
  score: number;
  violations: ConstraintViolation[];
}

// 搜索结果
export interface SearchResult {
  solution: RecommendedSlot;
  waitMinutes: number;
  utilizationScore: number;
  anesthetistLoadScore?: number;
}

// ========== API 类型 ==========

// 分页参数
export interface PaginationParams {
  page: number;
  limit: number;
}

// 分页结果
export interface PaginatedResult<T> {
  data: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

// 过滤参数
export interface SurgeryFilters {
  date?: string;
  status?: 'pending' | 'recommended' | 'scheduled' | 'in_progress' | 'completed' | 'cancelled';
  surgeon?: string;
  urgencyLevel?: number;
}

// 统计
export interface UtilizationStats {
  roomId: number;
  roomName: string;
  totalSlots: number;
  scheduledSlots: number;
  utilizationPercent: number;
}
