require('dotenv').config();
const request = require('supertest');
const mongoose = require('mongoose');
const redis = require('../config/redis');
const app = require('../src/app');
const { signToken } = require('../src/utils/jwt');
const { getUsageCostSummary, getUsageCostHistory } = require('../src/services/analytics.service');

describe('Analytics API (/api/analytics/usage-cost)', () => {
  const tokenA = signToken({ sub: 'test-user-a', role: 'admin', tenantId: 'companya' });
  const tokenB = signToken({ sub: 'test-user-b', role: 'admin', tenantId: 'companyb' });

  const from = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000).toISOString();
  const to = new Date().toISOString();

  afterAll(async () => {
    await mongoose.disconnect();
    await redis.quit();
  });

  test('Returns 401 without a token', async () => {
    const res = await request(app).get('/api/analytics/usage-cost');
    expect(res.status).toBe(401);
  });

  test('Returns 200 with a tenant A token and matches service output', async () => {
    const resSummary = await request(app)
      .get('/api/analytics/usage-cost')
      .query({ from, to })
      .set('Authorization', `Bearer ${tokenA}`);

    expect(resSummary.status).toBe(200);
    const serviceSummary = await getUsageCostSummary('companya', { from, to });
    expect(resSummary.body.totalCost).toBe(serviceSummary.totalCost);
    expect(resSummary.body.totalUnits).toBe(serviceSummary.totalUnits);
    expect(resSummary.body.eventCount).toBe(serviceSummary.eventCount);
    expect(resSummary.body.byService).toEqual(serviceSummary.byService);

    const resHistory = await request(app)
      .get('/api/analytics/usage-cost')
      .query({ scope: 'daily', from, to })
      .set('Authorization', `Bearer ${tokenA}`);

    expect(resHistory.status).toBe(200);
    const serviceHistory = await getUsageCostHistory('companya', { scope: 'daily', from, to });
    expect(resHistory.body.series).toHaveLength(serviceHistory.series.length);
    expect(resHistory.body.series[0]?.cost).toBe(serviceHistory.series[0]?.cost);
  });

  test('Returns 400 for scope=yearly', async () => {
    const res = await request(app)
      .get('/api/analytics/usage-cost')
      .query({ scope: 'yearly', from, to })
      .set('Authorization', `Bearer ${tokenA}`);

    expect(res.status).toBe(400);
  });

  test('Tenant B token never returns Tenant A data', async () => {
    const resA = await request(app)
      .get('/api/analytics/usage-cost')
      .query({ from, to })
      .set('Authorization', `Bearer ${tokenA}`);

    const resB = await request(app)
      .get('/api/analytics/usage-cost')
      .query({ from, to })
      .set('Authorization', `Bearer ${tokenB}`);

    expect(resA.status).toBe(200);
    expect(resB.status).toBe(200);
    expect(resB.body.totalCost).not.toBe(resA.body.totalCost);

    const serviceB = await getUsageCostSummary('companyb', { from, to });
    expect(resB.body.totalCost).toBe(serviceB.totalCost);
  });
});
