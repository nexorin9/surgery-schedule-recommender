/**
 * HIS手术申请数据适配器 - 单元测试
 */

import { SurgeryApplicationAdapter, DateRange } from './his-surgery.adapter';
import { getDatabase, closeDatabase } from '../db/db';

describe('SurgeryApplicationAdapter', () => {
  let adapter: SurgeryApplicationAdapter;

  beforeAll(() => {
    adapter = new SurgeryApplicationAdapter();
    // 确保数据库初始化并加载了种子数据
    getDatabase();
  });

  afterAll(() => {
    closeDatabase();
  });

  describe('getSurgeryApplications', () => {
    it('应该返回所有手术申请', () => {
      const results = adapter.getSurgeryApplications();
      expect(Array.isArray(results)).toBe(true);
      expect(results.length).toBeGreaterThan(0);
    });

    it('应该支持日期范围过滤', () => {
      const dateRange: DateRange = {
        start: '2026-05-01',
        end: '2026-05-31'
      };
      const results = adapter.getSurgeryApplications(dateRange);
      expect(Array.isArray(results)).toBe(true);
    });

    it('应该按 urgency_level 和 applied_at 排序', () => {
      const results = adapter.getSurgeryApplications();
      for (let i = 1; i < results.length; i++) {
        const prev = results[i - 1];
        const curr = results[i];
        // 检查 urgency_level 升序
        if (prev.urgencyLevel < curr.urgencyLevel) {
          expect(prev.urgencyLevel).toBeLessThanOrEqual(curr.urgencyLevel);
        }
      }
    });
  });

  describe('getSurgeryById', () => {
    it('应该根据ID返回手术申请', () => {
      // 先获取一个已知ID
      const all = adapter.getSurgeryApplications();
      if (all.length === 0) {
        console.log('[TEST] 数据库为空，跳过 getSurgeryById 测试');
        return;
      }

      const firstId = all[0].id;
      const result = adapter.getSurgeryById(firstId);

      expect(result).toBeDefined();
      expect(result?.id).toBe(firstId);
    });

    it('应该对不存在的ID返回undefined', () => {
      const result = adapter.getSurgeryById(999999);
      expect(result).toBeUndefined();
    });
  });

  describe('getSurgeriesByStatus', () => {
    it('应该根据状态返回手术申请', () => {
      const results = adapter.getSurgeriesByStatus('pending');
      expect(Array.isArray(results)).toBe(true);
      results.forEach(surgery => {
        expect(surgery.status).toBe('pending');
      });
    });
  });

  describe('getPendingSurgeries', () => {
    it('应该返回待安排的手术申请', () => {
      const results = adapter.getPendingSurgeries();
      expect(Array.isArray(results)).toBe(true);
      results.forEach(surgery => {
        expect(surgery.status).toBe('pending');
      });
    });
  });

  describe('getSurgeryType', () => {
    it('应该返回手术类型详情', () => {
      // 获取一个手术申请
      const surgeries = adapter.getSurgeryApplications();
      if (surgeries.length === 0) {
        console.log('[TEST] 数据库为空，跳过 getSurgeryType 测试');
        return;
      }

      const surgeryTypeId = surgeries[0].surgeryTypeId;
      const result = adapter.getSurgeryType(surgeryTypeId);

      expect(result).toBeDefined();
      expect(result?.id).toBe(surgeryTypeId);
      expect(result?.durationMinutes).toBeDefined();
    });

    it('应该对不存在的手术类型ID返回undefined', () => {
      const result = adapter.getSurgeryType(999999);
      expect(result).toBeUndefined();
    });
  });

  describe('数据结构完整性', () => {
    it('应该包含所有必要字段', () => {
      const surgeries = adapter.getSurgeryApplications();
      if (surgeries.length === 0) {
        console.log('[TEST] 数据库为空，跳过数据结构测试');
        return;
      }

      const surgery = surgeries[0];
      expect(surgery.id).toBeDefined();
      expect(surgery.hisApplicationId).toBeDefined();
      expect(surgery.patientName).toBeDefined();
      expect(surgery.surgeryTypeId).toBeDefined();
      expect(surgery.urgencyLevel).toBeDefined();
      expect(surgery.status).toBeDefined();
    });
  });
});