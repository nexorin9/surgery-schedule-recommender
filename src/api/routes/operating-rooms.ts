import { Router } from 'express';
import { resourceAdapter } from '../../adapters/resource.adapter';

const router = Router();

/**
 * @route GET /api/operating-rooms
 * @description 获取所有手术室列表
 * @returns {Object} data - 手术室列表数组
 * @returns {number} data[].id - 手术室ID
 * @returns {string} data[].name - 手术室名称
 * @returns {string} data[].roomType - 手术室类型
 * @example GET /api/operating-rooms
 */
router.get('/', (_req, res) => {
  try {
    const rooms = resourceAdapter.getOperatingRooms();
    res.json({ data: rooms });
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch operating rooms', message: (error as Error).message });
  }
});

/**
 * @route GET /api/operating-rooms/:id
 * @description 获取指定ID的手术室详情
 * @param {number} id - 手术室ID
 * @returns {Object} 手术室对象
 * @returns {404} 手术室不存在
 * @example GET /api/operating-rooms/1
 */
router.get('/:id', (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (isNaN(id)) {
      res.status(400).json({ error: 'Invalid operating room ID' });
      return;
    }

    const room = resourceAdapter.getOperatingRoomById(id);
    if (!room) {
      res.status(404).json({ error: 'Operating room not found' });
      return;
    }

    res.json(room);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch operating room', message: (error as Error).message });
  }
});

/**
 * @route GET /api/operating-rooms/:id/schedule
 * @description 获取指定手术室在某日的排班信息
 * @param {number} id - 手术室ID
 * @param {string} date - 查询日期 (YYYY-MM-DD格式)
 * @returns {Object} roomId - 手术室ID
 * @returns {string} roomName - 手术室名称
 * @returns {string} date - 查询日期
 * @returns {Array} scheduledSurgeries - 已排手术列表
 * @returns {Array} availableSlots - 可用时间槽列表
 * @returns {400} 缺少date参数或参数格式错误
 * @returns {404} 手术室不存在
 * @example GET /api/operating-rooms/1/schedule?date=2026-05-06
 */
router.get('/:id/schedule', (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    const { date } = req.query;

    if (isNaN(id)) {
      res.status(400).json({ error: 'Invalid operating room ID' });
      return;
    }

    if (!date || typeof date !== 'string') {
      res.status(400).json({ error: 'date query parameter is required (YYYY-MM-DD)' });
      return;
    }

    const room = resourceAdapter.getOperatingRoomById(id);
    if (!room) {
      res.status(404).json({ error: 'Operating room not found' });
      return;
    }

    const schedule = resourceAdapter.getRoomScheduleForDate(id, date);
    const availableSlots = resourceAdapter.getAvailableTimeSlots(id, date, 60); // Default 60 min duration

    res.json({
      roomId: id,
      roomName: room.name,
      date,
      scheduledSurgeries: schedule,
      availableSlots
    });
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch schedule', message: (error as Error).message });
  }
});

export default router;
