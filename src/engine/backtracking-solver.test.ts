/**
 * 回溯搜索推荐引擎 - 单元测试
 */

import {
  BacktrackingSolver,
  SolverOptions,
} from './backtracking-solver';

import {
  TimeSlot,
  SearchResult,
} from '../models/types';

describe('BacktrackingSolver', () => {
  let solver: BacktrackingSolver;

  // 模拟数据
  const mockTimeSlots: TimeSlot[] = [
    {
      date: '2026-05-07',
      startTime: '09:00',
      endTime: '10:00',
      roomId: 1,
      isAvailable: true,
    },
    {
      date: '2026-05-07',
      startTime: '14:00',
      endTime: '15:00',
      roomId: 1,
      isAvailable: true,
    },
    {
      date: '2026-05-08',
      startTime: '10:00',
      endTime: '11:00',
      roomId: 2,
      isAvailable: true,
    },
  ];

  beforeEach(() => {
    solver = new BacktrackingSolver();
  });

  describe('构造函数和选项', () => {
    it('应使用默认选项创建', () => {
      const defaultSolver = new BacktrackingSolver();
      const options = defaultSolver.getOptions();

      expect(options.maxWaitDays).toBe(3);
      expect(options.preferEarlySlots).toBe(true);
      expect(options.loadBalancing).toBe(true);
    });

    it('应接受自定义选项', () => {
      const customOptions: SolverOptions = {
        maxWaitDays: 5,
        preferEarlySlots: false,
        loadBalancing: false,
      };
      const customSolver = new BacktrackingSolver(customOptions);
      const options = customSolver.getOptions();

      expect(options.maxWaitDays).toBe(5);
      expect(options.preferEarlySlots).toBe(false);
      expect(options.loadBalancing).toBe(false);
    });

    it('应支持部分选项更新', () => {
      solver.setOptions({ maxWaitDays: 7 });
      const options = solver.getOptions();

      expect(options.maxWaitDays).toBe(7);
      expect(options.preferEarlySlots).toBe(true); // 保持默认值
      expect(options.loadBalancing).toBe(true); // 保持默认值
    });
  });

  describe('rankSolutions', () => {
    it('应对空列表返回空结果', () => {
      const result = solver.rankSolutions([]);
      expect(result).toEqual([]);
    });

    it('应对单解列表正确排序', () => {
      const searchResults: SearchResult[] = [
        {
          solution: {
            rank: 0,
            roomId: 1,
            roomName: '1号手术室',
            date: '2026-05-07',
            startTime: '09:00',
            endTime: '10:00',
            waitMinutes: 1440, // 1天
            score: 0,
            violations: [],
          },
          waitMinutes: 1440,
          utilizationScore: 0.3,
        },
      ];

      const ranked = solver.rankSolutions(searchResults);

      expect(ranked.length).toBe(1);
      expect(ranked[0].solution.rank).toBe(1);
      expect(ranked[0].solution.score).toBeGreaterThan(0);
    });

    it('应按综合评分降序排列', () => {
      const searchResults: SearchResult[] = [
        {
          solution: {
            rank: 0,
            roomId: 1,
            roomName: '1号手术室',
            date: '2026-05-08',
            startTime: '09:00',
            endTime: '10:00',
            waitMinutes: 2880, // 2天
            score: 0,
            violations: [],
          },
          waitMinutes: 2880,
          utilizationScore: 0.5,
        },
        {
          solution: {
            rank: 0,
            roomId: 2,
            roomName: '2号手术室',
            date: '2026-05-07',
            startTime: '09:00',
            endTime: '10:00',
            waitMinutes: 1440, // 1天
            score: 0,
            violations: [],
          },
          waitMinutes: 1440,
          utilizationScore: 0.3,
        },
        {
          solution: {
            rank: 0,
            roomId: 3,
            roomName: '3号手术室',
            date: '2026-05-09',
            startTime: '09:00',
            endTime: '10:00',
            waitMinutes: 4320, // 3天
            score: 0,
            violations: [],
          },
          waitMinutes: 4320,
          utilizationScore: 0.7,
        },
      ];

      const ranked = solver.rankSolutions(searchResults);

      expect(ranked.length).toBe(3);
      // 第一名应该是等待时间最短的（1天）
      expect(ranked[0].solution.roomId).toBe(2);
      expect(ranked[0].waitMinutes).toBe(1440);
      // 最后一名应该是等待时间最长的（3天）
      expect(ranked[2].solution.roomId).toBe(3);
      expect(ranked[2].waitMinutes).toBe(4320);
    });

    it('应考虑负载均衡评分', () => {
      const searchResults: SearchResult[] = [
        {
          solution: {
            rank: 0,
            roomId: 1,
            roomName: '1号手术室',
            date: '2026-05-07',
            startTime: '09:00',
            endTime: '10:00',
            waitMinutes: 1440,
            score: 0,
            violations: [],
          },
          waitMinutes: 1440,
          utilizationScore: 0.9, // 高利用率
        },
        {
          solution: {
            rank: 0,
            roomId: 2,
            roomName: '2号手术室',
            date: '2026-05-07',
            startTime: '09:00',
            endTime: '10:00',
            waitMinutes: 1440,
            score: 0,
            violations: [],
          },
          waitMinutes: 1440,
          utilizationScore: 0.2, // 低利用率
        },
      ];

      const ranked = solver.rankSolutions(searchResults);

      // 低利用率的手术室应该排名更高（因为负载更均衡）
      expect(ranked[0].solution.roomId).toBe(2);
      expect(ranked[0].utilizationScore).toBe(0.2);
    });

    it('应正确设置rank值', () => {
      const searchResults: SearchResult[] = mockTimeSlots.map((slot, index) => ({
        solution: {
          rank: 0,
          roomId: slot.roomId,
          roomName: `${slot.roomId}号手术室`,
          date: slot.date,
          startTime: slot.startTime,
          endTime: slot.endTime,
          waitMinutes: (index + 1) * 1440,
          score: 0,
          violations: [],
        },
        waitMinutes: (index + 1) * 1440,
        utilizationScore: 0.3 + index * 0.1,
      }));

      const ranked = solver.rankSolutions(searchResults);

      ranked.forEach((r, index) => {
        expect(r.solution.rank).toBe(index + 1);
      });
    });

    it('应正确归一化评分', () => {
      const searchResults: SearchResult[] = [
        {
          solution: {
            rank: 0,
            roomId: 1,
            roomName: '1号手术室',
            date: '2026-05-07',
            startTime: '09:00',
            endTime: '10:00',
            waitMinutes: 0,
            score: 0,
            violations: [],
          },
          waitMinutes: 0,
          utilizationScore: 0,
        },
        {
          solution: {
            rank: 0,
            roomId: 2,
            roomName: '2号手术室',
            date: '2026-05-07',
            startTime: '09:00',
            endTime: '10:00',
            waitMinutes: 2880,
            score: 0,
            violations: [],
          },
          waitMinutes: 2880,
          utilizationScore: 1,
        },
      ];

      const ranked = solver.rankSolutions(searchResults);

      // 等待时间最短、利用率居中的应该分数更高
      expect(ranked[0].totalScore).toBeGreaterThan(ranked[1].totalScore);
      // 分数应该在0-100之间
      expect(ranked[0].solution.score).toBeLessThanOrEqual(100);
      expect(ranked[0].solution.score).toBeGreaterThanOrEqual(0);
    });
  });

  describe('时间处理', () => {
    it('应正确计算等待分钟数', () => {
      // 通过rankSolutions间接测试
      const searchResults: SearchResult[] = [
        {
          solution: {
            rank: 0,
            roomId: 1,
            roomName: '1号手术室',
            date: '2026-05-07',
            startTime: '09:00',
            endTime: '10:00',
            waitMinutes: 1440,
            score: 0,
            violations: [],
          },
          waitMinutes: 1440,
          utilizationScore: 0.5,
        },
      ];

      const ranked = solver.rankSolutions(searchResults);
      expect(ranked[0].waitMinutes).toBe(1440);
    });

    it('应正确处理利用率边界情况', () => {
      // 全空手术室
      const emptyOR: SearchResult[] = [
        {
          solution: {
            rank: 0,
            roomId: 1,
            roomName: '1号手术室',
            date: '2026-05-07',
            startTime: '09:00',
            endTime: '10:00',
            waitMinutes: 1440,
            score: 0,
            violations: [],
          },
          waitMinutes: 1440,
          utilizationScore: 0,
        },
      ];

      const rankedEmpty = solver.rankSolutions(emptyOR);
      expect(rankedEmpty[0].utilizationScore).toBe(0);

      // 全满手术室
      const fullOR: SearchResult[] = [
        {
          solution: {
            rank: 0,
            roomId: 2,
            roomName: '2号手术室',
            date: '2026-05-07',
            startTime: '09:00',
            endTime: '10:00',
            waitMinutes: 1440,
            score: 0,
            violations: [],
          },
          waitMinutes: 1440,
          utilizationScore: 1,
        },
      ];

      const rankedFull = solver.rankSolutions(fullOR);
      expect(rankedFull[0].utilizationScore).toBe(1);
    });
  });
});