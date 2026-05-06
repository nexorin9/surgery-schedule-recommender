import { Router } from 'express';
import { resourceAdapter } from '../../adapters/resource.adapter';
import { getDatabase } from '../../db/db';

const router = Router();

// 默认工作时间：08:00 - 18:00 (10小时)
const DEFAULT_WORK_START = '08:00';
const DEFAULT_WORK_END = '18:00';

/**
 * @route GET /api/statistics/utilization
 * @description 获取手术室利用率统计
 * @param {string} startDate - 开始日期 (YYYY-MM-DD格式)
 * @param {string} endDate - 结束日期 (YYYY-MM-DD格式)
 * @returns {string} startDate - 查询开始日期
 * @returns {string} endDate - 查询结束日期
 * @returns {Array} data - 各手术室利用率列表
 * @returns {number} data[].roomId - 手术室ID
 * @returns {string} data[].roomName - 手术室名称
 * @returns {number} utilizationPercent - 利用率百分比
 * @returns {number} data[].totalHours - 总工作小时数
 * @returns {number} data[].scheduledHours - 已排程小时数
 * @returns {Object} data[].breakdown - 按日统计
 * @returns {400} 缺少必需参数
 * @example GET /api/statistics/utilization?startDate=2026-05-01&endDate=2026-05-06
 */
router.get('/utilization', (req, res) => {
  try {
    const { startDate, endDate } = req.query;

    if (!startDate || !endDate) {
      res.status(400).json({ error: 'startDate and endDate are required' });
      return;
    }

    const db = getDatabase();
    const rooms = resourceAdapter.getOperatingRooms();

    // 将时间字符串转换为分钟
    const workStartMinutes = timeToMinutes(DEFAULT_WORK_START);
    const workEndMinutes = timeToMinutes(DEFAULT_WORK_END);
    const dailyWorkMinutes = workEndMinutes - workStartMinutes; // 600分钟 = 10小时

    const utilizationData = rooms.map(room => {
      // 计算日期范围内的天数
      const dayCount = getDaysBetween(startDate as string, endDate as string);
      const totalMinutes = dayCount * dailyWorkMinutes;

      // 查询该手术室在日期范围内的所有排班
      const stmt = db.prepare(`
        SELECT start_time, end_time
        FROM room_schedules
        WHERE room_id = ? AND date >= ? AND date <= ? AND status != 'cancelled'
        ORDER BY date ASC, start_time ASC
      `);

      const schedules = stmt.all(room.id, startDate, endDate) as { start_time: string; end_time: string }[];

      // 计算已排程的总分钟数
      let scheduledMinutes = 0;
      const breakdown: { date: string; scheduledMinutes: number; utilizationPercent: number }[] = [];

      // 按日期分组计算
      const schedulesByDate = new Map<string, { start_time: string; end_time: string }[]>();
      for (const schedule of schedules) {
        // 从 room_schedules 表中没有直接的 date 列，需要从查询中推断
        // 实际上 room_schedules 有 date 列，但我们之前的查询没有用到
        // 重新查询以获取日期信息
      }

      // 重新查询获取日期信息
      const stmtWithDate = db.prepare(`
        SELECT date, start_time, end_time
        FROM room_schedules
        WHERE room_id = ? AND date >= ? AND date <= ? AND status != 'cancelled'
        ORDER BY date ASC, start_time ASC
      `);

      const schedulesWithDate = stmtWithDate.all(room.id, startDate, endDate) as { date: string; start_time: string; end_time: string }[];

      // 按日期分组
      const byDate = new Map<string, number>();
      for (const schedule of schedulesWithDate) {
        const startMinutes = timeToMinutes(schedule.start_time);
        const endMinutes = timeToMinutes(schedule.end_time);
        const duration = Math.max(0, endMinutes - startMinutes);

        const existing = byDate.get(schedule.date) || 0;
        byDate.set(schedule.date, existing + duration);
        scheduledMinutes += duration;
      }

      // 构建每日 Breakdown
      const dateSet = new Set<string>();
      for (const schedule of schedulesWithDate) {
        dateSet.add(schedule.date);
      }

      for (const date of dateSet) {
        const dayScheduled = byDate.get(date) || 0;
        breakdown.push({
          date,
          scheduledMinutes: dayScheduled,
          utilizationPercent: Math.round((dayScheduled / dailyWorkMinutes) * 100 * 10) / 10
        });
      }

      // 计算利用率
      const utilizationPercent = totalMinutes > 0
        ? Math.round((scheduledMinutes / totalMinutes) * 100 * 10) / 10
        : 0;

      return {
        roomId: room.id,
        roomName: room.name,
        utilizationPercent,
        totalHours: Math.round(totalMinutes / 60 * 10) / 10,
        scheduledHours: Math.round(scheduledMinutes / 60 * 10) / 10,
        breakdown
      };
    });

    res.json({
      startDate,
      endDate,
      totalDays: getDaysBetween(startDate as string, endDate as string),
      workHoursPerDay: dailyWorkMinutes / 60,
      data: utilizationData
    });
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch utilization', message: (error as Error).message });
  }
});

/**
 * 将时间字符串 (HH:MM) 转换为分钟数
 */
function timeToMinutes(time: string): number {
  const [hours, minutes] = time.split(':').map(Number);
  return hours * 60 + minutes;
}

/**
 * 计算两个日期之间的天数（含首尾）
 */
function getDaysBetween(startDate: string, endDate: string): number {
  const start = new Date(startDate);
  const end = new Date(endDate);
  const diffTime = Math.abs(end.getTime() - start.getTime());
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24)) + 1;
  return diffDays;
}

export default router;
