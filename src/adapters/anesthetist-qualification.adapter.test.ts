/**
 * 麻醉师资质数据适配器 - 单元测试
 */

import { AnesthetistQualificationAdapter } from './anesthetist-qualification.adapter';
import { getDatabase, closeDatabase } from '../db/db';
import { SurgeryApplicationAdapter } from './his-surgery.adapter';

describe('AnesthetistQualificationAdapter', () => {
  let adapter: AnesthetistQualificationAdapter;
  let surgeryAdapter: SurgeryApplicationAdapter;

  beforeAll(() => {
    adapter = new AnesthetistQualificationAdapter();
    surgeryAdapter = new SurgeryApplicationAdapter();
    // 确保数据库初始化并加载了种子数据
    getDatabase();
  });

  afterAll(() => {
    closeDatabase();
  });

  describe('getAllAnesthetists', () => {
    it('应该返回所有活跃的麻醉师', () => {
      const results = adapter.getAllAnesthetists();
      expect(Array.isArray(results)).toBe(true);
      expect(results.length).toBeGreaterThan(0);
    });

    it('应该按资质等级降序排序', () => {
      const results = adapter.getAllAnesthetists();
      for (let i = 1; i < results.length; i++) {
        const prev = results[i - 1];
        const curr = results[i];
        expect(prev.qualificationLevel).toBeGreaterThanOrEqual(curr.qualificationLevel);
      }
    });

    it('每个麻醉师应该包含所有必要字段', () => {
      const results = adapter.getAllAnesthetists();
      if (results.length === 0) {
        console.log('[TEST] 数据库为空，跳过字段完整性测试');
        return;
      }
      const anesthetist = results[0];
      expect(anesthetist.id).toBeDefined();
      expect(anesthetist.code).toBeDefined();
      expect(anesthetist.name).toBeDefined();
      expect(anesthetist.qualificationLevel).toBeDefined();
      expect(anesthetist.status).toBeDefined();
    });
  });

  describe('getAnesthetistById', () => {
    it('应该根据ID返回麻醉师', () => {
      const all = adapter.getAllAnesthetists();
      if (all.length === 0) {
        console.log('[TEST] 数据库为空，跳过 getAnesthetistById 测试');
        return;
      }

      const firstId = all[0].id;
      const result = adapter.getAnesthetistById(firstId);

      expect(result).toBeDefined();
      expect(result?.id).toBe(firstId);
      expect(result?.code).toBe(all[0].code);
    });

    it('应该对不存在的ID返回undefined', () => {
      const result = adapter.getAnesthetistById(999999);
      expect(result).toBeUndefined();
    });
  });

  describe('getAnesthetistsForSurgeryType', () => {
    it('应该返回可配合指定手术类型的麻醉师', () => {
      // 先获取一个手术类型
      const surgeries = surgeryAdapter.getSurgeryApplications();
      if (surgeries.length === 0) {
        console.log('[TEST] 数据库为空，跳过 getAnesthetistsForSurgeryType 测试');
        return;
      }

      const surgeryTypeId = surgeries[0].surgeryTypeId;
      const results = adapter.getAnesthetistsForSurgeryType(surgeryTypeId);

      expect(Array.isArray(results)).toBe(true);
      // 验证每个返回的麻醉师都有该手术类型的资质
      results.forEach(anesthetist => {
        const qual = adapter.checkQualification(anesthetist.id, surgeryTypeId);
        expect(qual).toBeDefined();
      });
    });

    it('应该返回空数组当没有麻醉师有资质时', () => {
      const results = adapter.getAnesthetistsForSurgeryType(999999);
      expect(Array.isArray(results)).toBe(true);
      expect(results.length).toBe(0);
    });
  });

  describe('getQualificationsForAnesthetist', () => {
    it('应该返回麻醉师的资质列表', () => {
      const anesthetists = adapter.getAllAnesthetists();
      if (anesthetists.length === 0) {
        console.log('[TEST] 数据库为空，跳过 getQualificationsForAnesthetist 测试');
        return;
      }

      const result = adapter.getQualificationsForAnesthetist(anesthetists[0].id);
      expect(Array.isArray(result)).toBe(true);
      result.forEach(qual => {
        expect(qual.doctorId).toBe(anesthetists[0].id);
        expect(qual.doctorType).toBe('anesthetist');
        expect(qual.surgeryTypeId).toBeDefined();
      });
    });
  });

  describe('checkQualification', () => {
    it('应该正确检查麻醉师资质', () => {
      const surgeries = surgeryAdapter.getSurgeryApplications();
      if (surgeries.length === 0) {
        console.log('[TEST] 数据库为空，跳过 checkQualification 测试');
        return;
      }

      const surgeryTypeId = surgeries[0].surgeryTypeId;
      const qualifiedAnesthetists = adapter.getAnesthetistsForSurgeryType(surgeryTypeId);

      if (qualifiedAnesthetists.length === 0) {
        console.log('[TEST] 没有符合条件的麻醉师，跳过 checkQualification 测试');
        return;
      }

      const qualifiedAnesthetist = qualifiedAnesthetists[0];
      const result = adapter.checkQualification(qualifiedAnesthetist.id, surgeryTypeId);

      expect(result).toBeDefined();
      expect(result?.doctorId).toBe(qualifiedAnesthetist.id);
      expect(result?.surgeryTypeId).toBe(surgeryTypeId);
    });

    it('应该对无资质情况返回undefined', () => {
      // 使用一个不存在的组合
      const result = adapter.checkQualification(999999, 999999);
      expect(result).toBeUndefined();
    });
  });

  describe('getQualifiedAnesthetistCount', () => {
    it('应该返回有资质麻醉师的数量', () => {
      const surgeries = surgeryAdapter.getSurgeryApplications();
      if (surgeries.length === 0) {
        console.log('[TEST] 数据库为空，跳过 getQualifiedAnesthetistCount 测试');
        return;
      }

      const surgeryTypeId = surgeries[0].surgeryTypeId;
      const count = adapter.getQualifiedAnesthetistCount(surgeryTypeId);

      expect(typeof count).toBe('number');
      expect(count).toBeGreaterThanOrEqual(0);

      // 验证数量与 getAnesthetistsForSurgeryType 一致
      const list = adapter.getAnesthetistsForSurgeryType(surgeryTypeId);
      expect(count).toBe(list.length);
    });

    it('对不存在的手术类型应返回0', () => {
      const count = adapter.getQualifiedAnesthetistCount(999999);
      expect(count).toBe(0);
    });
  });

  describe('getAvailableAnesthetists', () => {
    it('应该返回指定日期可用的麻醉师', () => {
      const results = adapter.getAvailableAnesthetists('2026-05-06');
      expect(Array.isArray(results)).toBe(true);
      results.forEach(anesthetist => {
        expect(anesthetist.status).toBe('active');
      });
    });
  });

  describe('getAvailableAnesthetistsForSurgery', () => {
    it('应该返回指定日期可用的且有资质的麻醉师', () => {
      const surgeries = surgeryAdapter.getSurgeryApplications();
      if (surgeries.length === 0) {
        console.log('[TEST] 数据库为空，跳过 getAvailableAnesthetistsForSurgery 测试');
        return;
      }

      const surgeryTypeId = surgeries[0].surgeryTypeId;
      const results = adapter.getAvailableAnesthetistsForSurgery(surgeryTypeId, '2026-05-06');

      expect(Array.isArray(results)).toBe(true);
      // 验证每个返回的麻醉师都有该手术类型的资质
      results.forEach(anesthetist => {
        const qual = adapter.checkQualification(anesthetist.id, surgeryTypeId);
        expect(qual).toBeDefined();
      });
    });
  });
});