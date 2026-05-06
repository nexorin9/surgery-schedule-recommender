/**
 * 手术室和器械数据适配器
 * 从SQLite读取手术室和器械库存数据
 */

import { getDatabase } from '../db/db';
import { OperatingRoom, Equipment } from '../models/types';

export class ResourceAdapter {
  /**
   * 获取所有手术室
   * @returns 手术室列表
   */
  getOperatingRooms(): OperatingRoom[] {
    const db = getDatabase();

    const stmt = db.prepare(`
      SELECT
        id,
        code,
        name,
        floor,
        room_type as roomType,
        equipment,
        status,
        created_at as createdAt
      FROM operating_rooms
      WHERE status = 'active'
      ORDER BY code ASC
    `);

    const rows = stmt.all() as any[];
    return rows.map(row => this.mapRowToOperatingRoom(row));
  }

  /**
   * 根据ID获取手术室
   * @param id 手术室ID
   * @returns 手术室或undefined
   */
  getOperatingRoomById(id: number): OperatingRoom | undefined {
    const db = getDatabase();

    const stmt = db.prepare(`
      SELECT
        id,
        code,
        name,
        floor,
        room_type as roomType,
        equipment,
        status,
        created_at as createdAt
      FROM operating_rooms
      WHERE id = ?
    `);

    const row = stmt.get(id) as any;
    if (!row) return undefined;

    return this.mapRowToOperatingRoom(row);
  }

  /**
   * 根据手术室代码获取手术室
   * @param code 手术室代码
   * @returns 手术室或undefined
   */
  getOperatingRoomByCode(code: string): OperatingRoom | undefined {
    const db = getDatabase();

    const stmt = db.prepare(`
      SELECT
        id,
        code,
        name,
        floor,
        room_type as roomType,
        equipment,
        status,
        created_at as createdAt
      FROM operating_rooms
      WHERE code = ?
    `);

    const row = stmt.get(code) as any;
    if (!row) return undefined;

    return this.mapRowToOperatingRoom(row);
  }

  /**
   * 获取手术室的设备类型列表
   * @param orId 手术室ID
   * @returns 设备类型代码列表
   */
  getOREquipmentTypes(orId: number): string[] {
    const db = getDatabase();

    const stmt = db.prepare(`
      SELECT e.equipment_type as equipmentType
      FROM room_equipment re
      INNER JOIN equipment e ON re.equipment_id = e.id
      WHERE re.room_id = ? AND e.status = 'active'
      GROUP BY e.equipment_type
    `);

    const rows = stmt.all(orId) as { equipmentType: string }[];
    return rows.map(row => row.equipmentType);
  }

  /**
   * 获取手术室的设备详情
   * @param orId 手术室ID
   * @returns 设备列表（含数量）
   */
  getOREquipmentDetails(orId: number): (Equipment & { quantity: number })[] {
    const db = getDatabase();

    const stmt = db.prepare(`
      SELECT
        e.id,
        e.code,
        e.name,
        e.equipment_type as equipmentType,
        e.quantity,
        e.available_quantity as availableQuantity,
        e.status,
        e.location,
        e.created_at as createdAt,
        re.quantity as roomQuantity
      FROM room_equipment re
      INNER JOIN equipment e ON re.equipment_id = e.id
      WHERE re.room_id = ? AND e.status = 'active'
      ORDER BY e.equipment_type ASC, e.name ASC
    `);

    const rows = stmt.all(orId) as any[];
    return rows.map(row => ({
      id: row.id,
      code: row.code,
      name: row.name,
      equipmentType: row.equipmentType,
      quantity: row.quantity,
      availableQuantity: row.availableQuantity,
      status: row.status,
      location: row.location,
      createdAt: row.createdAt,
      roomQuantity: row.roomQuantity
    } as any));
  }

  /**
   * 获取所有器械
   * @returns 器械列表
   */
  getAllEquipment(): Equipment[] {
    const db = getDatabase();

    const stmt = db.prepare(`
      SELECT
        id,
        code,
        name,
        equipment_type as equipmentType,
        quantity,
        available_quantity as availableQuantity,
        status,
        location,
        created_at as createdAt
      FROM equipment
      WHERE status = 'active'
      ORDER BY equipment_type ASC, name ASC
    `);

    const rows = stmt.all() as any[];
    return rows.map(row => this.mapRowToEquipment(row));
  }

  /**
   * 根据ID获取器械
   * @param id 器械ID
   * @returns 器械或undefined
   */
  getEquipmentById(id: number): Equipment | undefined {
    const db = getDatabase();

    const stmt = db.prepare(`
      SELECT
        id,
        code,
        name,
        equipment_type as equipmentType,
        quantity,
        available_quantity as availableQuantity,
        status,
        location,
        created_at as createdAt
      FROM equipment
      WHERE id = ?
    `);

    const row = stmt.get(id) as any;
    if (!row) return undefined;

    return this.mapRowToEquipment(row);
  }

  /**
   * 根据器械类型获取器械列表
   * @param equipmentType 器械类型
   * @returns 器械列表
   */
  getEquipmentByType(equipmentType: string): Equipment[] {
    const db = getDatabase();

    const stmt = db.prepare(`
      SELECT
        id,
        code,
        name,
        equipment_type as equipmentType,
        quantity,
        available_quantity as availableQuantity,
        status,
        location,
        created_at as createdAt
      FROM equipment
      WHERE equipment_type = ? AND status = 'active'
      ORDER BY name ASC
    `);

    const rows = stmt.all(equipmentType) as any[];
    return rows.map(row => this.mapRowToEquipment(row));
  }

  /**
   * 获取器械可用性
   * @param equipmentIds 器械ID列表
   * @param date 可选的日期（用于考虑预约情况）
   * @returns 器械可用性映射
   */
  getEquipmentAvailability(equipmentIds: number[], _date?: string): Map<number, { total: number; available: number }> {
    const db = getDatabase();

    const result = new Map<number, { total: number; available: number }>();

    if (equipmentIds.length === 0) {
      return result;
    }

    const placeholders = equipmentIds.map(() => '?').join(',');

    let query = `
      SELECT
        id,
        quantity,
        available_quantity as availableQuantity
      FROM equipment
      WHERE id IN (${placeholders}) AND status = 'active'
    `;

    const stmt = db.prepare(query);
    const rows = stmt.all(...equipmentIds) as any[];

    for (const row of rows) {
      result.set(row.id, {
        total: row.quantity,
        available: row.availableQuantity
      });
    }

    return result;
  }

  /**
   * 检查手术室是否有所需的全部器械
   * @param orId 手术室ID
   * @param requiredEquipmentTypes 需要的器械类型列表
   * @returns 是否全部满足
   */
  hasRequiredEquipment(orId: number, requiredEquipmentTypes: string[]): { hasAll: boolean; missing: string[] } {
    const orEquipmentTypes = this.getOREquipmentTypes(orId);
    const missing = requiredEquipmentTypes.filter(type => !orEquipmentTypes.includes(type));

    return {
      hasAll: missing.length === 0,
      missing
    };
  }

  /**
   * 获取手术室某日的排班情况
   * @param orId 手术室ID
   * @param date 日期（YYYY-MM-DD）
   * @returns 排班记录（含空闲时间段）
   */
  getRoomScheduleForDate(orId: number, date: string): { startTime: string; endTime: string; surgeryId?: number }[] {
    const db = getDatabase();

    const stmt = db.prepare(`
      SELECT
        start_time as startTime,
        end_time as endTime,
        surgery_id as surgeryId
      FROM room_schedules
      WHERE room_id = ? AND date = ? AND status != 'cancelled'
      ORDER BY start_time ASC
    `);

    const rows = stmt.all(orId, date) as any[];
    return rows.map(row => ({
      startTime: row.startTime,
      endTime: row.endTime,
      surgeryId: row.surgeryId
    }));
  }

  /**
   * 获取手术室的空闲时间槽
   * @param orId 手术室ID
   * @param date 日期
   * @param durationMinutes 需要的时长（分钟）
   * @param workHours 工作时间范围（默认 08:00-18:00）
   * @returns 空闲时间槽列表
   */
  getAvailableTimeSlots(
    orId: number,
    date: string,
    durationMinutes: number,
    workHours: { start: string; end: string } = { start: '08:00', end: '18:00' }
  ): { startTime: string; endTime: string }[] {
    const schedules = this.getRoomScheduleForDate(orId, date);
    const availableSlots: { startTime: string; endTime: string }[] = [];

    let currentTime = workHours.start;

    for (const schedule of schedules) {
      // 如果当前时间到排班开始有足够时间
      if (this.timeToMinutes(currentTime) + durationMinutes <= this.timeToMinutes(schedule.startTime)) {
        availableSlots.push({
          startTime: currentTime,
          endTime: schedule.startTime
        });
      }
      currentTime = schedule.endTime;
    }

    // 检查最后一个排班之后是否还有足够时间
    if (this.timeToMinutes(currentTime) + durationMinutes <= this.timeToMinutes(workHours.end)) {
      availableSlots.push({
        startTime: currentTime,
        endTime: workHours.end
      });
    }

    return availableSlots;
  }

  /**
   * 将时间字符串转换为分钟数
   */
  private timeToMinutes(time: string): number {
    const [hours, minutes] = time.split(':').map(Number);
    return hours * 60 + minutes;
  }

  /**
   * 将数据库行映射为 OperatingRoom 对象
   */
  private mapRowToOperatingRoom(row: any): OperatingRoom {
    return {
      id: row.id,
      code: row.code,
      name: row.name,
      floor: row.floor,
      roomType: row.roomType,
      equipment: JSON.parse(row.equipment || '[]'),
      status: row.status,
      createdAt: row.createdAt
    };
  }

  /**
   * 将数据库行映射为 Equipment 对象
   */
  private mapRowToEquipment(row: any): Equipment {
    return {
      id: row.id,
      code: row.code,
      name: row.name,
      equipmentType: row.equipmentType,
      quantity: row.quantity,
      availableQuantity: row.availableQuantity,
      status: row.status,
      location: row.location,
      createdAt: row.createdAt
    };
  }
}

// 导出单例
export const resourceAdapter = new ResourceAdapter();