/**
 * HIS手术申请数据适配器
 * 从SQLite读取手术申请数据，支持按日期范围筛选
 */

import { getDatabase } from '../db/db';
import { SurgeryApplication, SurgeryType } from '../models/types';

export interface DateRange {
  start: string; // YYYY-MM-DD
  end: string;   // YYYY-MM-DD
}

export class SurgeryApplicationAdapter {
  /**
   * 获取指定日期范围的手术申请
   * @param dateRange 可选的日期范围过滤
   * @returns 手术申请列表
   */
  getSurgeryApplications(dateRange?: DateRange): SurgeryApplication[] {
    const db = getDatabase();

    let query = `
      SELECT
        sa.id,
        sa.his_application_id as hisApplicationId,
        sa.patient_name as patientName,
        sa.patient_id as patientId,
        sa.gender,
        sa.age,
        sa.surgery_type_id as surgeryTypeId,
        sa.surgeon_id as surgeonId,
        sa.surgeon_name as surgeonName,
        sa.anesthetist_id as anesthetistId,
        sa.applied_at as appliedAt,
        sa.scheduled_date as scheduledDate,
        sa.scheduled_time as scheduledTime,
        sa.urgency_level as urgencyLevel,
        sa.status,
        sa.notes,
        sa.created_at as createdAt,
        sa.updated_at as updatedAt
      FROM surgeries sa
      WHERE 1=1
    `;

    const params: any[] = [];

    if (dateRange) {
      query += ` AND DATE(sa.applied_at) >= ? AND DATE(sa.applied_at) <= ?`;
      params.push(dateRange.start, dateRange.end);
    }

    query += ` ORDER BY sa.urgency_level ASC, sa.applied_at ASC`;

    const stmt = db.prepare(query);
    const rows = stmt.all(...params) as any[];

    return rows.map(row => this.mapRowToSurgeryApplication(row));
  }

  /**
   * 根据ID获取单个手术申请
   * @param id 手术申请ID
   * @returns 手术申请或undefined
   */
  getSurgeryById(id: number): SurgeryApplication | undefined {
    const db = getDatabase();

    const stmt = db.prepare(`
      SELECT
        sa.id,
        sa.his_application_id as hisApplicationId,
        sa.patient_name as patientName,
        sa.patient_id as patientId,
        sa.gender,
        sa.age,
        sa.surgery_type_id as surgeryTypeId,
        sa.surgeon_id as surgeonId,
        sa.surgeon_name as surgeonName,
        sa.anesthetist_id as anesthetistId,
        sa.applied_at as appliedAt,
        sa.scheduled_date as scheduledDate,
        sa.scheduled_time as scheduledTime,
        sa.urgency_level as urgencyLevel,
        sa.status,
        sa.notes,
        sa.created_at as createdAt,
        sa.updated_at as updatedAt
      FROM surgeries sa
      WHERE sa.id = ?
    `);

    const row = stmt.get(id) as any;
    if (!row) return undefined;

    return this.mapRowToSurgeryApplication(row);
  }

  /**
   * 根据状态获取手术申请
   * @param status 手术状态
   * @returns 手术申请列表
   */
  getSurgeriesByStatus(status: SurgeryApplication['status']): SurgeryApplication[] {
    const db = getDatabase();

    const stmt = db.prepare(`
      SELECT
        sa.id,
        sa.his_application_id as hisApplicationId,
        sa.patient_name as patientName,
        sa.patient_id as patientId,
        sa.gender,
        sa.age,
        sa.surgery_type_id as surgeryTypeId,
        sa.surgeon_id as surgeonId,
        sa.surgeon_name as surgeonName,
        sa.anesthetist_id as anesthetistId,
        sa.applied_at as appliedAt,
        sa.scheduled_date as scheduledDate,
        sa.scheduled_time as scheduledTime,
        sa.urgency_level as urgencyLevel,
        sa.status,
        sa.notes,
        sa.created_at as createdAt,
        sa.updated_at as updatedAt
      FROM surgeries sa
      WHERE sa.status = ?
      ORDER BY sa.urgency_level ASC, sa.applied_at ASC
    `);

    const rows = stmt.all(status) as any[];
    return rows.map(row => this.mapRowToSurgeryApplication(row));
  }

  /**
   * 获取未安排的手术申请（待排手术）
   * @returns 待安排的手术申请列表
   */
  getPendingSurgeries(): SurgeryApplication[] {
    return this.getSurgeriesByStatus('pending');
  }

  /**
   * 获取指定外科医生的手术申请
   * @param surgeonId 医生ID
   * @returns 手术申请列表
   */
  getSurgeriesBySurgeon(surgeonId: number): SurgeryApplication[] {
    const db = getDatabase();

    const stmt = db.prepare(`
      SELECT
        sa.id,
        sa.his_application_id as hisApplicationId,
        sa.patient_name as patientName,
        sa.patient_id as patientId,
        sa.gender,
        sa.age,
        sa.surgery_type_id as surgeryTypeId,
        sa.surgeon_id as surgeonId,
        sa.surgeon_name as surgeonName,
        sa.anesthetist_id as anesthetistId,
        sa.applied_at as appliedAt,
        sa.scheduled_date as scheduledDate,
        sa.scheduled_time as scheduledTime,
        sa.urgency_level as urgencyLevel,
        sa.status,
        sa.notes,
        sa.created_at as createdAt,
        sa.updated_at as updatedAt
      FROM surgeries sa
      WHERE sa.surgeon_id = ?
      ORDER BY sa.urgency_level ASC, sa.applied_at ASC
    `);

    const rows = stmt.all(surgeonId) as any[];
    return rows.map(row => this.mapRowToSurgeryApplication(row));
  }

  /**
   * 获取手术类型详情
   * @param surgeryTypeId 手术类型ID
   * @returns 手术类型或undefined
   */
  getSurgeryType(surgeryTypeId: number): SurgeryType | undefined {
    const db = getDatabase();

    const stmt = db.prepare(`
      SELECT
        id,
        code,
        name,
        duration_minutes as durationMinutes,
        required_equipment as requiredEquipment,
        complexity_level as complexityLevel,
        created_at as createdAt
      FROM surgery_types
      WHERE id = ?
    `);

    const row = stmt.get(surgeryTypeId) as any;
    if (!row) return undefined;

    return {
      ...row,
      requiredEquipment: JSON.parse(row.requiredEquipment || '[]')
    } as SurgeryType;
  }

  /**
   * 更新手术申请状态
   * @param id 手术申请ID
   * @param status 新状态
   * @returns 是否成功
   */
  updateSurgeryStatus(id: number, status: SurgeryApplication['status']): boolean {
    const db = getDatabase();

    const stmt = db.prepare(`
      UPDATE surgeries
      SET status = ?, updated_at = datetime('now')
      WHERE id = ?
    `);

    const result = stmt.run(status, id);
    return result.changes > 0;
  }

  /**
   * 更新手术安排信息
   * @param id 手术申请ID
   * @param scheduledDate 安排日期
   * @param scheduledTime 安排时间
   * @param roomId 手术室ID
   * @returns 是否成功
   */
  scheduleSurgery(
    id: number,
    scheduledDate: string,
    scheduledTime: string,
    _roomId?: number
  ): boolean {
    const db = getDatabase();

    const stmt = db.prepare(`
      UPDATE surgeries
      SET scheduled_date = ?,
          scheduled_time = ?,
          status = 'scheduled',
          updated_at = datetime('now')
      WHERE id = ?
    `);

    const result = stmt.run(scheduledDate, scheduledTime, id);
    return result.changes > 0;
  }

  /**
   * 将数据库行映射为 SurgeryApplication 对象
   */
  private mapRowToSurgeryApplication(row: any): SurgeryApplication {
    return {
      id: row.id,
      hisApplicationId: row.hisApplicationId,
      patientName: row.patientName,
      patientId: row.patientId,
      gender: row.gender,
      age: row.age,
      surgeryTypeId: row.surgeryTypeId,
      surgeonId: row.surgeonId,
      surgeonName: row.surgeonName,
      anesthetistId: row.anesthetistId,
      appliedAt: row.appliedAt,
      scheduledDate: row.scheduledDate,
      scheduledTime: row.scheduledTime,
      urgencyLevel: row.urgencyLevel,
      status: row.status,
      notes: row.notes,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt
    };
  }
}

// 导出单例
export const surgeryApplicationAdapter = new SurgeryApplicationAdapter();