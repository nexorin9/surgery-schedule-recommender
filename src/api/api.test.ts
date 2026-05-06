/**
 * API 集成测试
 */

import request from 'supertest';
import app from './server';
import { getDatabase, closeDatabase } from '../db/db';
import { surgeryApplicationAdapter } from '../adapters/his-surgery.adapter';
import { resourceAdapter } from '../adapters/resource.adapter';

describe('API Integration Tests', () => {
  beforeAll(() => {
    // 初始化数据库
    getDatabase();
  });

  afterAll(() => {
    closeDatabase();
  });

  describe('Health Endpoints', () => {
    it('GET /health should return 200 and status ok', async () => {
      const response = await request(app).get('/health');
      expect(response.status).toBe(200);
      expect(response.body.status).toBe('ok');
      expect(response.body.timestamp).toBeDefined();
    });

    it('GET /api/health should return 200 with db status', async () => {
      const response = await request(app).get('/api/health');
      expect(response.status).toBe(200);
      expect(response.body.status).toBe('ok');
      expect(response.body.db).toBe('connected');
      expect(response.body.timestamp).toBeDefined();
    });
  });

  describe('Surgeries Endpoints', () => {
    it('GET /api/surgeries should return 200 with surgery list', async () => {
      const response = await request(app).get('/api/surgeries');
      expect(response.status).toBe(200);
      expect(response.body.data).toBeDefined();
      expect(Array.isArray(response.body.data)).toBe(true);
      expect(response.body.pagination).toBeDefined();
      expect(response.body.pagination.total).toBeGreaterThanOrEqual(0);
    });

    it('GET /api/surgeries should support pagination parameters', async () => {
      const response = await request(app).get('/api/surgeries?page=1&limit=5');
      expect(response.status).toBe(200);
      expect(response.body.pagination.page).toBe(1);
      expect(response.body.pagination.limit).toBe(5);
    });

    it('GET /api/surgeries should return X-Total-Count header', async () => {
      const response = await request(app).get('/api/surgeries');
      expect(response.headers['x-total-count']).toBeDefined();
    });

    it('GET /api/surgeries should support date filtering', async () => {
      const today = new Date().toISOString().split('T')[0];
      const response = await request(app).get(`/api/surgeries?date=${today}`);
      expect(response.status).toBe(200);
    });

    it('GET /api/surgeries should support status filtering', async () => {
      const response = await request(app).get('/api/surgeries?status=pending');
      expect(response.status).toBe(200);
      response.body.data.forEach((surgery: any) => {
        expect(surgery.status).toBe('pending');
      });
    });

    it('GET /api/surgeries/:id should return surgery by id', async () => {
      const surgeries = surgeryApplicationAdapter.getPendingSurgeries();
      if (surgeries.length === 0) {
        console.log('[TEST] No surgeries in database, skipping surgery by id test');
        return;
      }

      const surgeryId = surgeries[0].id;
      const response = await request(app).get(`/api/surgeries/${surgeryId}`);
      expect(response.status).toBe(200);
      expect(response.body.id).toBe(surgeryId);
    });

    it('GET /api/surgeries/:id should return 404 for non-existent surgery', async () => {
      const response = await request(app).get('/api/surgeries/999999');
      expect(response.status).toBe(404);
      expect(response.body.error).toBe('Surgery not found');
    });

    it('GET /api/surgeries/:id should return 400 for invalid id', async () => {
      const response = await request(app).get('/api/surgeries/invalid');
      expect(response.status).toBe(400);
      expect(response.body.error).toBe('Invalid surgery ID');
    });
  });

  describe('Operating Rooms Endpoints', () => {
    it('GET /api/operating-rooms should return 200 with room list', async () => {
      const response = await request(app).get('/api/operating-rooms');
      expect(response.status).toBe(200);
      expect(response.body.data).toBeDefined();
      expect(Array.isArray(response.body.data)).toBe(true);
    });

    it('GET /api/operating-rooms/:id should return room by id', async () => {
      const rooms = resourceAdapter.getOperatingRooms();
      if (rooms.length === 0) {
        console.log('[TEST] No operating rooms in database, skipping room by id test');
        return;
      }

      const roomId = rooms[0].id;
      const response = await request(app).get(`/api/operating-rooms/${roomId}`);
      expect(response.status).toBe(200);
      expect(response.body.id).toBe(roomId);
    });

    it('GET /api/operating-rooms/:id should return 404 for non-existent room', async () => {
      const response = await request(app).get('/api/operating-rooms/999999');
      expect(response.status).toBe(404);
      expect(response.body.error).toBe('Operating room not found');
    });

    it('GET /api/operating-rooms/:id should return 400 for invalid id', async () => {
      const response = await request(app).get('/api/operating-rooms/invalid');
      expect(response.status).toBe(400);
      expect(response.body.error).toBe('Invalid operating room ID');
    });

    it('GET /api/operating-rooms/:id/schedule should return schedule with date', async () => {
      const rooms = resourceAdapter.getOperatingRooms();
      if (rooms.length === 0) {
        console.log('[TEST] No operating rooms in database, skipping schedule test');
        return;
      }

      const roomId = rooms[0].id;
      const today = new Date().toISOString().split('T')[0];
      const response = await request(app).get(`/api/operating-rooms/${roomId}/schedule?date=${today}`);
      expect(response.status).toBe(200);
      expect(response.body.roomId).toBe(roomId);
      expect(response.body.date).toBe(today);
      expect(response.body.scheduledSurgeries).toBeDefined();
      expect(response.body.availableSlots).toBeDefined();
    });

    it('GET /api/operating-rooms/:id/schedule should return 400 without date', async () => {
      const rooms = resourceAdapter.getOperatingRooms();
      if (rooms.length === 0) {
        console.log('[TEST] No operating rooms in database, skipping schedule test');
        return;
      }

      const roomId = rooms[0].id;
      const response = await request(app).get(`/api/operating-rooms/${roomId}/schedule`);
      expect(response.status).toBe(400);
      expect(response.body.error).toContain('date');
    });
  });

  describe('Recommend Endpoints', () => {
    it('POST /api/recommend should return 400 without surgeryId', async () => {
      const response = await request(app)
        .post('/api/recommend')
        .send({});
      expect(response.status).toBe(400);
      expect(response.body.error).toBe('surgeryId is required');
    });

    it('POST /api/recommend should return 404 for non-existent surgery', async () => {
      const response = await request(app)
        .post('/api/recommend')
        .send({ surgeryId: 999999 });
      expect(response.status).toBe(404);
      expect(response.body.error).toBe('Surgery application not found');
    });

    it('POST /api/recommend should return recommendations for valid surgery', async () => {
      const surgeries = surgeryApplicationAdapter.getPendingSurgeries();
      if (surgeries.length === 0) {
        console.log('[TEST] No pending surgeries in database, skipping recommend test');
        return;
      }

      const surgeryId = surgeries[0].id;
      const response = await request(app)
        .post('/api/recommend')
        .send({ surgeryId });
      expect(response.status).toBe(200);
      expect(response.body.surgeryId).toBe(surgeryId);
      expect(response.body.recommendations).toBeDefined();
      expect(Array.isArray(response.body.recommendations)).toBe(true);
    });

    it('POST /api/recommend/batch should return 400 without surgeryIds', async () => {
      const response = await request(app)
        .post('/api/recommend/batch')
        .send({});
      expect(response.status).toBe(400);
      expect(response.body.error).toBe('surgeryIds must be a non-empty array');
    });

    it('POST /api/recommend/batch should return 400 for empty array', async () => {
      const response = await request(app)
        .post('/api/recommend/batch')
        .send({ surgeryIds: [] });
      expect(response.status).toBe(400);
      expect(response.body.error).toBe('surgeryIds must be a non-empty array');
    });

    it('POST /api/recommend/batch should return batch results', async () => {
      const surgeries = surgeryApplicationAdapter.getPendingSurgeries();
      if (surgeries.length === 0) {
        console.log('[TEST] No pending surgeries in database, skipping batch recommend test');
        return;
      }

      const surgeryIds = surgeries.slice(0, 2).map(s => s.id);
      const response = await request(app)
        .post('/api/recommend/batch')
        .send({ surgeryIds });
      expect(response.status).toBe(200);
      expect(response.body.total).toBe(surgeryIds.length);
      expect(response.body.results).toBeDefined();
      expect(Array.isArray(response.body.results)).toBe(true);
      expect(response.body.successCount).toBeGreaterThanOrEqual(0);
      expect(response.body.failCount).toBeGreaterThanOrEqual(0);
    });
  });

  describe('Error Handling', () => {
    it('should return 404 for unknown routes', async () => {
      const response = await request(app).get('/api/unknown');
      expect(response.status).toBe(404);
    });

    it('should handle server errors gracefully', async () => {
      // Test with malformed request body
      const response = await request(app)
        .post('/api/recommend')
        .set('Content-Type', 'application/json')
        .send('invalid json');
      // Should not crash, return 400 or 500
      expect([400, 500]).toContain(response.status);
    });
  });
});