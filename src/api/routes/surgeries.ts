import { Router } from 'express';
import { surgeryApplicationAdapter } from '../../adapters/his-surgery.adapter';
import { logger } from '../../utils/logger';

const router = Router();

/**
 * @route GET /api/surgeries
 * @description 获取手术申请列表
 * @param {string} [date] - 筛选日期 (YYYY-MM-DD格式)
 * @param {string} [page=1] - 页码
 * @param {string} [limit=10] - 每页数量
 * @param {string} [status] - 状态筛选 (pending/scheduled/completed)
 * @param {string} [surgeon] - 主刀医生姓名筛选
 * @returns {Object} data - 手术申请列表
 * @returns {Object} pagination - 分页信息 { page, limit, total, totalPages }
 * @example GET /api/surgeries?date=2026-05-06&page=1&limit=20
 * @example GET /api/surgeries?status=pending&surgeon=张医生
 */
router.get('/', (req: any, res: any) => {
  try {
    const requestId = req.requestId || 'unknown';
    const { date, page = '1', limit = '10', status, surgeon } = req.query;

    req.reqLogger?.debug(`[${requestId}] GET /api/surgeries called with date: ${date}, page: ${page}, limit: ${limit}`);

    const pageNum = parseInt(page as string, 10);
    const limitNum = parseInt(limit as string, 10);
    const offset = (pageNum - 1) * limitNum;

    const dateRange = date ? { start: date as string, end: date as string } : undefined;
    const surgeries = surgeryApplicationAdapter.getSurgeryApplications(dateRange);

    // Apply filters
    let filtered = surgeries;
    if (status) {
      filtered = filtered.filter(s => s.status === status);
      req.reqLogger?.debug(`[${requestId}] Filtering by status: ${status}`);
    }
    if (surgeon) {
      filtered = filtered.filter(s => s.surgeonName?.toLowerCase().includes((surgeon as string).toLowerCase()));
      req.reqLogger?.debug(`[${requestId}] Filtering by surgeon: ${surgeon}`);
    }

    // Pagination
    const total = filtered.length;
    const paginated = filtered.slice(offset, offset + limitNum);

    req.reqLogger?.info(`[${requestId}] Returning ${paginated.length}/${total} surgeries`);
    res.setHeader('X-Total-Count', total.toString());
    res.json({
      data: paginated,
      pagination: {
        page: pageNum,
        limit: limitNum,
        total,
        totalPages: Math.ceil(total / limitNum)
      }
    });
  } catch (error) {
    req.reqLogger?.error(`[${req.requestId || 'unknown'}] Failed to fetch surgeries`, { error: (error as Error).message });
    logger.error('Failed to fetch surgeries', { error: (error as Error).message });
    res.status(500).json({ error: 'Failed to fetch surgeries', message: (error as Error).message });
  }
});

/**
 * @route GET /api/surgeries/:id
 * @description 获取指定ID的手术申请详情
 * @param {number} id - 手术申请ID
 * @returns {Object} 手术申请对象
 * @returns {404} 手术申请不存在
 * @example GET /api/surgeries/1
 */
router.get('/:id', (req: any, res: any) => {
  try {
    const requestId = req.requestId || 'unknown';
    const id = parseInt(req.params.id, 10);

    req.reqLogger?.debug(`[${requestId}] GET /api/surgeries/:id called with id: ${id}`);

    if (isNaN(id)) {
      req.reqLogger?.warn(`[${requestId}] Invalid surgery ID: ${req.params.id}`);
      res.status(400).json({ error: 'Invalid surgery ID' });
      return;
    }

    const surgery = surgeryApplicationAdapter.getSurgeryById(id);
    if (!surgery) {
      req.reqLogger?.warn(`[${requestId}] Surgery not found: ${id}`);
      res.status(404).json({ error: 'Surgery not found' });
      return;
    }

    req.reqLogger?.info(`[${requestId}] Returning surgery: ${surgery.patientName}`);
    res.json(surgery);
  } catch (error) {
    req.reqLogger?.error(`[${req.requestId || 'unknown'}] Failed to fetch surgery`, { error: (error as Error).message });
    logger.error('Failed to fetch surgery', { error: (error as Error).message });
    res.status(500).json({ error: 'Failed to fetch surgery', message: (error as Error).message });
  }
});

export default router;
