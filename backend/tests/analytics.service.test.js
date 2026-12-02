require('dotenv').config();
const mongoose = require('mongoose');
const { getTenantConnection } = require('../src/config/tenantConnection');
const { getModels } = require('../src/models');
const { getUsageCostSummary, getUsageCostHistory } = require('../src/services/analytics.service');

describe('Analytics Service', () => {
  const from = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000).toISOString();
  const to = new Date().toISOString();

  afterAll(async () => {
    await mongoose.disconnect();
  });

  test('Summary matches manual sum for both tenants', async () => {
    for (const tenantId of ['companya', 'companyb']) {
      const summary = await getUsageCostSummary(tenantId, { from, to });
      const conn = await getTenantConnection(tenantId);
      const { UsageEvent } = getModels(conn);

      const docs = await UsageEvent.find({
        timestamp: { $gte: new Date(from), $lte: new Date(to) },
      }).lean();

      const manualCost = Math.round(docs.reduce((acc, d) => acc + d.cost, 0) * 100) / 100;
      const manualUnits = docs.reduce((acc, d) => acc + d.units, 0);

      expect(summary.eventCount).toBe(docs.length);
      expect(summary.totalCost).toBeCloseTo(manualCost, 2);
      expect(summary.totalUnits).toBe(manualUnits);
    }
  });

  test('Scopes add up: daily, weekly, and monthly series sums equal summary totalCost', async () => {
    const summary = await getUsageCostSummary('companya', { from, to });

    for (const scope of ['daily', 'weekly', 'monthly']) {
      const history = await getUsageCostHistory('companya', { scope, from, to });
      const seriesCost = Math.round(history.series.reduce((acc, item) => acc + item.cost, 0) * 100) / 100;
      const seriesEvents = history.series.reduce((acc, item) => acc + item.events, 0);

      expect(seriesCost).toBeCloseTo(summary.totalCost, 1);
      expect(seriesEvents).toBe(summary.eventCount);
    }
  });

  test('Ordering: series is sorted ascending by periodStart', async () => {
    for (const scope of ['daily', 'weekly', 'monthly']) {
      const history = await getUsageCostHistory('companya', { scope, from, to });
      for (let i = 1; i < history.series.length; i++) {
        const prev = new Date(history.series[i - 1].periodStart).getTime();
        const curr = new Date(history.series[i].periodStart).getTime();
        expect(curr).toBeGreaterThan(prev);
      }
    }
  });

  test('Isolation: companya and companyb totals differ and neither includes the other', async () => {
    const summaryA = await getUsageCostSummary('companya', { from, to });
    const summaryB = await getUsageCostSummary('companyb', { from, to });

    expect(summaryA.totalCost).not.toBe(summaryB.totalCost);

    const connA = await getTenantConnection('companya');
    const connB = await getTenantConnection('companyb');
    const { UsageEvent: ModelA } = getModels(connA);
    const { UsageEvent: ModelB } = getModels(connB);

    const sampleA = await ModelA.findOne().lean();
    expect(sampleA).not.toBeNull();
    const leakInB = await ModelB.findById(sampleA._id).lean();
    expect(leakInB).toBeNull();
  });

  test('Empty range: 2020 range returns totalCost 0 and empty series', async () => {
    const emptyFrom = '2020-01-01T00:00:00.000Z';
    const emptyTo = '2020-01-31T23:59:59.999Z';

    const summary = await getUsageCostSummary('companya', { from: emptyFrom, to: emptyTo });
    expect(summary.totalCost).toBe(0);
    expect(summary.eventCount).toBe(0);
    expect(summary.byService).toEqual([]);

    const history = await getUsageCostHistory('companya', { scope: 'daily', from: emptyFrom, to: emptyTo });
    expect(history.series).toEqual([]);
  });

  test('Validation: invalid date, from > to, invalid scope, and invalid timezone each throw', async () => {
    await expect(
      getUsageCostSummary('companya', { from: 'not-a-date', to })
    ).rejects.toThrow('Invalid date');

    await expect(
      getUsageCostSummary('companya', {
        from: '2026-12-01T00:00:00.000Z',
        to: '2026-11-01T00:00:00.000Z',
      })
    ).rejects.toThrow('"from" must be before "to"');

    await expect(
      getUsageCostHistory('companya', { scope: 'yearly', from, to })
    ).rejects.toThrow('Invalid scope');

    await expect(
      getUsageCostHistory('companya', { scope: 'daily', from, to, timezone: 'Invalid/Timezone' })
    ).rejects.toThrow();
  });

  test('Timezone: Asia/Kolkata shifts 20:00 UTC event into next local day bucket', async () => {
    const conn = await getTenantConnection('companya');
    const { UsageEvent } = getModels(conn);

    // 2021-06-15 20:00 UTC == 2021-06-16 01:30 IST (+05:30)
    const controlledTimestamp = new Date('2021-06-15T20:00:00.000Z');
    const created = await UsageEvent.create({
      serviceId: 'tz-test-service',
      units: 10,
      unitPrice: 1.5,
      timestamp: controlledTimestamp,
      traceId: 'tz-test-trace',
    });

    try {
      const history = await getUsageCostHistory('companya', {
        scope: 'daily',
        from: '2021-06-15T00:00:00.000Z',
        to: '2021-06-17T00:00:00.000Z',
        timezone: 'Asia/Kolkata',
      });

      expect(history.series).toHaveLength(1);
      // Midnight IST on 2021-06-16 is 2021-06-15T18:30:00.000Z
      expect(new Date(history.series[0].periodStart).toISOString()).toBe('2021-06-15T18:30:00.000Z');
      expect(history.series[0].cost).toBe(15);
    } finally {
      await UsageEvent.deleteOne({ _id: created._id });
    }
  });
});
