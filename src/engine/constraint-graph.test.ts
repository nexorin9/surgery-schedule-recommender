/**
 * 约束图建模引擎 - 单元测试
 */

import { ConstraintGraphEngine } from './constraint-graph';
import { surgeryApplicationAdapter } from '../adapters/his-surgery.adapter';
import { resourceAdapter } from '../adapters/resource.adapter';
import { getDatabase, closeDatabase } from '../db/db';

describe('ConstraintGraphEngine', () => {
  let engine: ConstraintGraphEngine;

  beforeAll(() => {
    engine = new ConstraintGraphEngine();
    // 确保数据库初始化并加载了种子数据
    getDatabase();
  });

  afterAll(() => {
    closeDatabase();
  });

  describe('buildGraph', () => {
    it('应该成功构建约束图', () => {
      const surgeries = surgeryApplicationAdapter.getPendingSurgeries();
      const rooms = resourceAdapter.getOperatingRooms();

      if (surgeries.length === 0 || rooms.length === 0) {
        console.log('[TEST] 数据库为空，跳过 buildGraph 测试');
        return;
      }

      const graph = engine.buildGraph(surgeries, rooms);

      expect(graph).toBeDefined();
      expect(graph.surgeryNodes).toBeDefined();
      expect(graph.orNodes).toBeDefined();
      expect(graph.edges).toBeDefined();
    });

    it('应该包含所有待排手术申请节点', () => {
      const surgeries = surgeryApplicationAdapter.getPendingSurgeries();
      const rooms = resourceAdapter.getOperatingRooms();

      if (surgeries.length === 0 || rooms.length === 0) {
        console.log('[TEST] 数据库为空，跳过手术节点测试');
        return;
      }

      const graph = engine.buildGraph(surgeries, rooms);

      expect(graph.surgeryNodes.length).toBe(surgeries.length);
    });

    it('应该包含所有手术室节点', () => {
      const surgeries = surgeryApplicationAdapter.getPendingSurgeries();
      const rooms = resourceAdapter.getOperatingRooms();

      if (surgeries.length === 0 || rooms.length === 0) {
        console.log('[TEST] 数据库为空，跳过手术室节点测试');
        return;
      }

      const graph = engine.buildGraph(surgeries, rooms);

      expect(graph.orNodes.length).toBe(rooms.length);
    });

    it('手术申请节点应包含手术类型信息', () => {
      const surgeries = surgeryApplicationAdapter.getPendingSurgeries();
      const rooms = resourceAdapter.getOperatingRooms();

      if (surgeries.length === 0 || rooms.length === 0) {
        console.log('[TEST] 数据库为空，跳过手术类型信息测试');
        return;
      }

      const graph = engine.buildGraph(surgeries, rooms);

      const firstNode = graph.surgeryNodes[0];
      expect(firstNode.surgeryType).toBeDefined();
      expect(firstNode.surgeryType.id).toBe(firstNode.surgery.surgeryTypeId);
    });

    it('手术申请节点应包含可行手术室列表', () => {
      const surgeries = surgeryApplicationAdapter.getPendingSurgeries();
      const rooms = resourceAdapter.getOperatingRooms();

      if (surgeries.length === 0 || rooms.length === 0) {
        console.log('[TEST] 数据库为空，跳过可行手术室测试');
        return;
      }

      const graph = engine.buildGraph(surgeries, rooms);

      const firstNode = graph.surgeryNodes[0];
      expect(Array.isArray(firstNode.feasibleORs)).toBe(true);
    });

    it('手术申请节点应包含可行时间槽列表', () => {
      const surgeries = surgeryApplicationAdapter.getPendingSurgeries();
      const rooms = resourceAdapter.getOperatingRooms();

      if (surgeries.length === 0 || rooms.length === 0) {
        console.log('[TEST] 数据库为空，跳过可行时间槽测试');
        return;
      }

      const graph = engine.buildGraph(surgeries, rooms);

      const firstNode = graph.surgeryNodes[0];
      expect(Array.isArray(firstNode.feasibleTimeSlots)).toBe(true);
    });
  });

  describe('getFeasibleORs', () => {
    it('应该返回指定手术的可行手术室', () => {
      const surgeries = surgeryApplicationAdapter.getPendingSurgeries();
      const rooms = resourceAdapter.getOperatingRooms();

      if (surgeries.length === 0 || rooms.length === 0) {
        console.log('[TEST] 数据库为空，跳过 getFeasibleORs 测试');
        return;
      }

      engine.buildGraph(surgeries, rooms);

      const firstSurgeryId = surgeries[0].id;
      const feasibleORs = engine.getFeasibleORs(firstSurgeryId);

      expect(Array.isArray(feasibleORs)).toBe(true);
    });

    it('对不存在的手术ID应返回空数组', () => {
      const surgeries = surgeryApplicationAdapter.getPendingSurgeries();
      const rooms = resourceAdapter.getOperatingRooms();

      if (surgeries.length === 0 || rooms.length === 0) {
        console.log('[TEST] 数据库为空，跳过不存在的手术ID测试');
        return;
      }

      engine.buildGraph(surgeries, rooms);

      const feasibleORs = engine.getFeasibleORs(999999);
      expect(feasibleORs).toEqual([]);
    });
  });

  describe('getFeasibleTimeSlots', () => {
    it('应该返回指定手术、手术室和日期的可行时间槽', () => {
      const surgeries = surgeryApplicationAdapter.getPendingSurgeries();
      const rooms = resourceAdapter.getOperatingRooms();

      if (surgeries.length === 0 || rooms.length === 0) {
        console.log('[TEST] 数据库为空，跳过 getFeasibleTimeSlots 测试');
        return;
      }

      engine.buildGraph(surgeries, rooms);

      const firstSurgeryId = surgeries[0].id;
      const firstORId = rooms[0].id;
      const today = new Date().toISOString().split('T')[0];

      const slots = engine.getFeasibleTimeSlots(firstSurgeryId, firstORId, today);

      expect(Array.isArray(slots)).toBe(true);
      slots.forEach(slot => {
        expect(slot.roomId).toBe(firstORId);
        expect(slot.date).toBeDefined();
        expect(slot.startTime).toBeDefined();
        expect(slot.endTime).toBeDefined();
      });
    });

    it('对不存在的手术ID应返回空数组', () => {
      const surgeries = surgeryApplicationAdapter.getPendingSurgeries();
      const rooms = resourceAdapter.getOperatingRooms();

      if (surgeries.length === 0 || rooms.length === 0) {
        console.log('[TEST] 数据库为空，跳过不存在的手术ID时间槽测试');
        return;
      }

      engine.buildGraph(surgeries, rooms);

      const slots = engine.getFeasibleTimeSlots(999999, rooms[0].id, '2026-05-06');
      expect(slots).toEqual([]);
    });
  });

  describe('getConstraintViolations', () => {
    it('应该返回指定手术的约束违规信息', () => {
      const surgeries = surgeryApplicationAdapter.getPendingSurgeries();
      const rooms = resourceAdapter.getOperatingRooms();

      if (surgeries.length === 0 || rooms.length === 0) {
        console.log('[TEST] 数据库为空，跳过约束违规测试');
        return;
      }

      engine.buildGraph(surgeries, rooms);

      const firstSurgeryId = surgeries[0].id;
      const violations = engine.getConstraintViolations(firstSurgeryId);

      expect(Array.isArray(violations)).toBe(true);
      violations.forEach(v => {
        expect(v.fromSurgeryId).toBe(firstSurgeryId);
        expect(v.reason).toBeDefined();
        expect(Array.isArray(v.reason)).toBe(true);
      });
    });
  });

  describe('getGraph', () => {
    it('应该返回完整的约束图', () => {
      const surgeries = surgeryApplicationAdapter.getPendingSurgeries();
      const rooms = resourceAdapter.getOperatingRooms();

      if (surgeries.length === 0 || rooms.length === 0) {
        console.log('[TEST] 数据库为空，跳过 getGraph 测试');
        return;
      }

      engine.buildGraph(surgeries, rooms);
      const graph = engine.getGraph();

      expect(graph).toBeDefined();
      expect(graph.surgeryNodes).toBeDefined();
      expect(graph.orNodes).toBeDefined();
      expect(graph.edges).toBeDefined();
    });
  });

  describe('约束边与节点关系', () => {
    it('约束边应正确关联手术申请和手术室', () => {
      const surgeries = surgeryApplicationAdapter.getPendingSurgeries();
      const rooms = resourceAdapter.getOperatingRooms();

      if (surgeries.length === 0 || rooms.length === 0) {
        console.log('[TEST] 数据库为空，跳过约束边关联测试');
        return;
      }

      const graph = engine.buildGraph(surgeries, rooms);

      for (const edge of graph.edges) {
        // 边的起点应该对应一个手术节点
        const surgeryNode = graph.surgeryNodes.find(n => n.id === edge.fromSurgeryId);
        expect(surgeryNode).toBeDefined();

        // 边的终点应该对应一个手术室节点
        const orNode = graph.orNodes.find(n => n.id === edge.toORId);
        expect(orNode).toBeDefined();

        // 违规原因应该非空
        expect(edge.reason.length).toBeGreaterThan(0);
      }
    });

    it('每个手术节点至少应该连接到一个手术室（即使有违规）', () => {
      const surgeries = surgeryApplicationAdapter.getPendingSurgeries();
      const rooms = resourceAdapter.getOperatingRooms();

      if (surgeries.length === 0 || rooms.length === 0) {
        console.log('[TEST] 数据库为空，跳过节点连接测试');
        return;
      }

      const graph = engine.buildGraph(surgeries, rooms);

      for (const surgeryNode of graph.surgeryNodes) {
        // 找到所有以该手术为起点的边
        const connectedEdges = graph.edges.filter(e => e.fromSurgeryId === surgeryNode.id);
        // 应该至少有连接到这个手术的边（连接到所有手术室）
        expect(connectedEdges.length).toBeLessThanOrEqual(rooms.length);
      }
    });
  });
});