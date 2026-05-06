import { Router } from 'express';
import { surgeryApplicationAdapter } from '../../adapters/his-surgery.adapter';
import { resourceAdapter } from '../../adapters/resource.adapter';
import { BacktrackingSolver } from '../../engine/backtracking-solver';
import { constraintGraphEngine } from '../../engine/constraint-graph';

const router = Router();

/**
 * @route POST /api/recommend
 * @description 为指定手术申请推荐最优手术室和时间槽
 * @param {Object} body - 请求体
 * @param {number} body.surgeryId - 手术申请ID
 * @returns {Object} surgeryId - 手术申请ID
 * @returns {Array} recommendations - 推荐列表
 * @returns {number} recommendations[].rank - 排名
 * @returns {number} recommendations[].roomId - 手术室ID
 * @returns {string} recommendations[].roomName - 手术室名称
 * @returns {string} recommendations[].date - 推荐日期
 * @returns {string} recommendations[].startTime - 开始时间
 * @returns {string} recommendations[].endTime - 结束时间
 * @returns {number} recommendations[].anesthetistId - 麻醉师ID
 * @returns {string} recommendations[].anesthetistName - 麻醉师姓名
 * @returns {number} recommendations[].waitMinutes - 预计等待分钟数
 * @returns {number} recommendations[].score - 综合评分
 * @returns {Array} recommendations[].violations - 违反的约束列表
 * @returns {400} 缺少surgeryId参数
 * @returns {404} 手术申请不存在
 * @example POST /api/recommend { "surgeryId": 1 }
 */
router.post('/', (req: any, res: any) => {
  try {
    const requestId = req.requestId || 'unknown';
    const { surgeryId } = req.body;

    req.reqLogger?.debug(`[${requestId}] POST /api/recommend called with surgeryId: ${surgeryId}`);

    if (!surgeryId) {
      req.reqLogger?.warn(`[${requestId}] Missing surgeryId in request`);
      res.status(400).json({ error: 'surgeryId is required' });
      return;
    }

    // Get surgery application
    const surgery = surgeryApplicationAdapter.getSurgeryById(surgeryId);
    if (!surgery) {
      req.reqLogger?.warn(`[${requestId}] Surgery application not found: ${surgeryId}`);
      res.status(404).json({ error: 'Surgery application not found' });
      return;
    }

    req.reqLogger?.info(`[${requestId}] Processing recommendation for surgery: ${surgery.patientName} (ID: ${surgeryId})`);

    // Get available resources
    const operatingRooms = resourceAdapter.getOperatingRooms();

    // Build constraint graph
    constraintGraphEngine.buildGraph([surgery], operatingRooms);

    // Find feasible solutions
    const solver = new BacktrackingSolver();
    const solutions = solver.findAllFeasibleSlots(surgery);

    const recommendations = solutions.map(sol => ({
      rank: sol.rank,
      roomId: sol.roomId,
      roomName: sol.roomName,
      date: sol.date,
      startTime: sol.startTime,
      endTime: sol.endTime,
      anesthetistId: sol.anesthetistId,
      anesthetistName: sol.anesthetistName,
      waitMinutes: sol.waitMinutes,
      score: sol.score,
      violations: sol.violations
    }));

    req.reqLogger?.info(`[${requestId}] Returning ${recommendations.length} recommendations`);
    res.json({
      surgeryId,
      recommendations
    });
  } catch (error) {
    req.reqLogger?.error(`[${req.requestId || 'unknown'}] Failed to generate recommendation`, { error: (error as Error).message });
    res.status(500).json({ error: 'Failed to generate recommendation', message: (error as Error).message });
  }
});

/**
 * @route POST /api/recommend/batch
 * @description 批量为多个手术申请生成推荐
 * @param {Object} body - 请求体
 * @param {number[]} body.surgeryIds - 手术申请ID数组
 * @returns {Object} total - 请求总数
 * @returns {number} successCount - 成功数量
 * @returns {number} failCount - 失败数量
 * @returns {Array} results - 结果列表
 * @returns {400} surgeryIds格式错误或为空数组
 * @example POST /api/recommend/batch { "surgeryIds": [1, 2, 3] }
 */
router.post('/batch', (req: any, res: any) => {
  try {
    const { surgeryIds } = req.body;

    if (!surgeryIds || !Array.isArray(surgeryIds) || surgeryIds.length === 0) {
      res.status(400).json({ error: 'surgeryIds must be a non-empty array' });
      return;
    }

    // Get available resources
    const operatingRooms = resourceAdapter.getOperatingRooms();

    // Process each surgery application
    const results = surgeryIds.map(surgeryId => {
      const surgery = surgeryApplicationAdapter.getSurgeryById(surgeryId);

      if (!surgery) {
        return {
          surgeryId,
          error: 'Surgery application not found'
        };
      }

      // Build constraint graph
      constraintGraphEngine.buildGraph([surgery], operatingRooms);

      // Find feasible solutions
      const solver = new BacktrackingSolver();
      const solutions = solver.findAllFeasibleSlots(surgery);

      const recommendations = solutions.map(sol => ({
        rank: sol.rank,
        roomId: sol.roomId,
        roomName: sol.roomName,
        date: sol.date,
        startTime: sol.startTime,
        endTime: sol.endTime,
        anesthetistId: sol.anesthetistId,
        anesthetistName: sol.anesthetistName,
        waitMinutes: sol.waitMinutes,
        score: sol.score,
        violations: sol.violations
      }));

      return {
        surgeryId,
        surgeryName: surgery.patientName,
        surgeryType: surgery.surgeryTypeId,
        urgencyLevel: surgery.urgencyLevel,
        recommendations
      };
    });

    // Count successes and failures
    const successCount = results.filter(r => !r.error).length;
    const failCount = results.length - successCount;

    res.json({
      total: results.length,
      successCount,
      failCount,
      results
    });
  } catch (error) {
    res.status(500).json({ error: 'Failed to generate batch recommendations', message: (error as Error).message });
  }
});

export default router;
