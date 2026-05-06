/**
 * 手术室和器械数据适配器 - 单元测试
 */

import { describe, it, expect } from '@jest/globals';

// 由于测试需要真实的数据库连接，我们先做一个简单的编译测试
describe('ResourceAdapter', () => {
  describe('getOperatingRooms', () => {
    it('should be defined', () => {
      // 验证模块可以正常导入
      const module = require('../resource.adapter');
      expect(module.ResourceAdapter).toBeDefined();
    });

    it('should have getOperatingRooms method', () => {
      const { ResourceAdapter } = require('../resource.adapter');
      const adapter = new ResourceAdapter();
      expect(typeof adapter.getOperatingRooms).toBe('function');
    });

    it('should have getOperatingRoomById method', () => {
      const { ResourceAdapter } = require('../resource.adapter');
      const adapter = new ResourceAdapter();
      expect(typeof adapter.getOperatingRoomById).toBe('function');
    });

    it('should have getOREquipmentTypes method', () => {
      const { ResourceAdapter } = require('../resource.adapter');
      const adapter = new ResourceAdapter();
      expect(typeof adapter.getOREquipmentTypes).toBe('function');
    });

    it('should have getEquipmentAvailability method', () => {
      const { ResourceAdapter } = require('../resource.adapter');
      const adapter = new ResourceAdapter();
      expect(typeof adapter.getEquipmentAvailability).toBe('function');
    });

    it('should have hasRequiredEquipment method', () => {
      const { ResourceAdapter } = require('../resource.adapter');
      const adapter = new ResourceAdapter();
      expect(typeof adapter.hasRequiredEquipment).toBe('function');
    });

    it('should have getAvailableTimeSlots method', () => {
      const { ResourceAdapter } = require('../resource.adapter');
      const adapter = new ResourceAdapter();
      expect(typeof adapter.getAvailableTimeSlots).toBe('function');
    });
  });
});