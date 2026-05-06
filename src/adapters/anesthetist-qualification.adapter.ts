/**
 * 麻醉师资质数据适配器
 * 从SQLite读取麻醉师资质数据（哪些麻醉师可配合哪些手术类型）
 */

import { getDatabase } from '../db/db';
import { Anesthetist, DoctorQualification } from '../models/types';

export class AnesthetistQualificationAdapter {
  /**
   * 获取所有麻醉师
   * @returns 麻醉师列表
   */
  getAllAnesthetists(): Anesthetist[] {
    const db = getDatabase();

    const stmt = db.prepare(`
      SELECT
        id,
        code,
        name,
        title,
        qualification_level as qualificationLevel,
        status,
        created_at as createdAt
      FROM anesthetists
      WHERE status = 'active'
      ORDER BY qualification_level DESC, name ASC
    `);

    const rows = stmt.all() as any[];
    return rows.map(row => this.mapRowToAnesthetist(row));
  }

  /**
   * 根据ID获取麻醉师
   * @param id 麻醉师ID
   * @returns 麻醉师或undefined
   */
  getAnesthetistById(id: number): Anesthetist | undefined {
    const db = getDatabase();

    const stmt = db.prepare(`
      SELECT
        id,
        code,
        name,
        title,
        qualification_level as qualificationLevel,
        status,
        created_at as createdAt
      FROM anesthetists
      WHERE id = ?
    `);

    const row = stmt.get(id) as any;
    if (!row) return undefined;

    return this.mapRowToAnesthetist(row);
  }

  /**
   * 获取可配合指定手术类型的麻醉师
   * @param surgeryTypeId 手术类型ID
   * @returns 符合条件的麻醉师列表（已按资质等级排序）
   */
  getAnesthetistsForSurgeryType(surgeryTypeId: number): Anesthetist[] {
    const db = getDatabase();

    const stmt = db.prepare(`
      SELECT
        a.id,
        a.code,
        a.name,
        a.title,
        a.qualification_level as qualificationLevel,
        a.status,
        a.created_at as createdAt,
        dq.qualification_level as certLevel,
        dq.certified_at as certifiedAt,
        dq.expires_at as expiresAt
      FROM anesthetists a
      INNER JOIN doctor_qualifications dq
        ON a.id = dq.doctor_id
        AND dq.doctor_type = 'anesthetist'
        AND dq.surgery_type_id = ?
      WHERE a.status = 'active'
        AND (dq.expires_at IS NULL OR dq.expires_at > datetime('now'))
      ORDER BY dq.qualification_level DESC, a.qualification_level DESC, a.name ASC
    `);

    const rows = stmt.all(surgeryTypeId) as any[];
    return rows.map(row => this.mapRowToAnesthetist(row));
  }

  /**
   * 获取麻醉师的资质详情
   * @param anesthetistId 麻醉师ID
   * @returns 资质列表
   */
  getQualificationsForAnesthetist(anesthetistId: number): DoctorQualification[] {
    const db = getDatabase();

    const stmt = db.prepare(`
      SELECT
        id,
        doctor_id as doctorId,
        doctor_type as doctorType,
        surgery_type_id as surgeryTypeId,
        qualification_level as qualificationLevel,
        certified_at as certifiedAt,
        expires_at as expiresAt
      FROM doctor_qualifications
      WHERE doctor_id = ? AND doctor_type = 'anesthetist'
      ORDER BY qualification_level DESC
    `);

    const rows = stmt.all(anesthetistId) as any[];
    return rows.map(row => this.mapRowToDoctorQualification(row));
  }

  /**
   * 检查麻醉师是否有资质配合指定手术类型
   * @param anesthetistId 麻醉师ID
   * @param surgeryTypeId 手术类型ID
   * @returns 资质详情或undefined（无资质或已过期）
   */
  checkQualification(anesthetistId: number, surgeryTypeId: number): DoctorQualification | undefined {
    const db = getDatabase();

    const stmt = db.prepare(`
      SELECT
        id,
        doctor_id as doctorId,
        doctor_type as doctorType,
        surgery_type_id as surgeryTypeId,
        qualification_level as qualificationLevel,
        certified_at as certifiedAt,
        expires_at as expiresAt
      FROM doctor_qualifications
      WHERE doctor_id = ?
        AND doctor_type = 'anesthetist'
        AND surgery_type_id = ?
        AND (expires_at IS NULL OR expires_at > datetime('now'))
    `);

    const row = stmt.get(anesthetistId, surgeryTypeId) as any;
    if (!row) return undefined;

    return this.mapRowToDoctorQualification(row);
  }

  /**
   * 获取有资质麻醉师的数量（用于判断是否可排程）
   * @param surgeryTypeId 手术类型ID
   * @returns 有资质的麻醉师数量
   */
  getQualifiedAnesthetistCount(surgeryTypeId: number): number {
    const db = getDatabase();

    const stmt = db.prepare(`
      SELECT COUNT(*) as count
      FROM anesthetists a
      INNER JOIN doctor_qualifications dq
        ON a.id = dq.doctor_id
        AND dq.doctor_type = 'anesthetist'
        AND dq.surgery_type_id = ?
      WHERE a.status = 'active'
        AND (dq.expires_at IS NULL OR dq.expires_at > datetime('now'))
    `);

    const result = stmt.get(surgeryTypeId) as { count: number };
    return result.count;
  }

  /**
   * 获取可用（未在手术中）的麻醉师
   * @param date  日期（YYYY-MM-DD）
   * @param timeRange 可选的时间段过滤
   * @returns 可用麻醉师列表
   */
  getAvailableAnesthetists(date: string, timeRange?: { start: string; end: string }): Anesthetist[] {
    const db = getDatabase();

    let query = `
      SELECT
        a.id,
        a.code,
        a.name,
        a.title,
        a.qualification_level as qualificationLevel,
        a.status,
        a.created_at as createdAt
      FROM anesthetists a
      WHERE a.status = 'active'
        AND a.id NOT IN (
          SELECT DISTINCT s.anesthetist_id
          FROM surgeries s
          WHERE s.scheduled_date = ?
            AND s.status IN ('scheduled', 'in_progress')
    `;

    const params: any[] = [date];

    if (timeRange) {
      query += ` AND s.scheduled_time < ? AND s.scheduled_time >= ?`;
      params.push(timeRange.end, timeRange.start);
    }

    query += `)`;
    query += ` ORDER BY a.qualification_level DESC, a.name ASC`;

    const stmt = db.prepare(query);
    const rows = stmt.all(...params) as any[];
    return rows.map(row => this.mapRowToAnesthetist(row));
  }

  /**
   * 获取可用麻醉师（按手术类型筛选）
   * @param surgeryTypeId 手术类型ID
   * @param date 日期
   * @returns 可用且有资质的麻醉师列表
   */
  getAvailableAnesthetistsForSurgery(
    surgeryTypeId: number,
    date: string
  ): Anesthetist[] {
    const db = getDatabase();

    const stmt = db.prepare(`
      SELECT
        a.id,
        a.code,
        a.name,
        a.title,
        a.qualification_level as qualificationLevel,
        a.status,
        a.created_at as createdAt
      FROM anesthetists a
      INNER JOIN doctor_qualifications dq
        ON a.id = dq.doctor_id
        AND dq.doctor_type = 'anesthetist'
        AND dq.surgery_type_id = ?
      WHERE a.status = 'active'
        AND (dq.expires_at IS NULL OR dq.expires_at > datetime('now'))
        AND a.id NOT IN (
          SELECT DISTINCT s.anesthetist_id
          FROM surgeries s
          WHERE s.scheduled_date = ?
            AND s.status IN ('scheduled', 'in_progress')
        )
      ORDER BY dq.qualification_level DESC, a.qualification_level DESC, a.name ASC
    `);

    const rows = stmt.all(surgeryTypeId, date) as any[];
    return rows.map(row => this.mapRowToAnesthetist(row));
  }

  /**
   * 将数据库行映射为 Anesthetist 对象
   */
  private mapRowToAnesthetist(row: any): Anesthetist {
    return {
      id: row.id,
      code: row.code,
      name: row.name,
      title: row.title,
      qualificationLevel: row.qualificationLevel,
      status: row.status,
      createdAt: row.createdAt
    };
  }

  /**
   * 将数据库行映射为 DoctorQualification 对象
   */
  private mapRowToDoctorQualification(row: any): DoctorQualification {
    return {
      id: row.id,
      doctorId: row.doctorId,
      doctorType: row.doctorType,
      surgeryTypeId: row.surgeryTypeId,
      qualificationLevel: row.qualificationLevel,
      certifiedAt: row.certifiedAt,
      expiresAt: row.expiresAt
    };
  }
}

// 导出单例
export const anesthetistQualificationAdapter = new AnesthetistQualificationAdapter();