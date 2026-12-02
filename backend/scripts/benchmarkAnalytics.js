require('dotenv').config();
const { performance } = require('perf_hooks');
const mongoose = require('mongoose');
const { getTenantConnection } = require('../src/config/tenantConnection');
const { getModels } = require('../src/models');
const { getUsageCostSummary, getUsageCostHistory } = require('../src/services/analytics.service');

const WARMUP = 5;
const ITERATIONS = 50;

function stats(durations) {
  const sorted = [...durations].sort((a, b) => a - b);
  const sum = sorted.reduce((acc, v) => acc + v, 0);
  const avg = sum / sorted.length;
  const p95Index = Math.ceil(0.95 * sorted.length) - 1;
  const p95 = sorted[Math.max(0, p95Index)];
  const max = sorted[sorted.length - 1];
  return {
    avg: avg.toFixed(2),
    p95: p95.toFixed(2),
    max: max.toFixed(2),
  };
}

async function measure(label, fn) {
  for (let i = 0; i < WARMUP; i++) {
    await fn();
  }
  const times = [];
  for (let i = 0; i < ITERATIONS; i++) {
    const t0 = performance.now();
    await fn();
    times.push(performance.now() - t0);
  }
  const s = stats(times);
  console.log(`  ${label.padEnd(18)} | avg: ${s.avg} ms | p95: ${s.p95} ms | max: ${s.max} ms`);
}

function extractStage(plan) {
  if (!plan) return 'UNKNOWN';
  if (plan.inputStage) return `${plan.stage} -> ${extractStage(plan.inputStage)}`;
  return plan.stage;
}

async function run() {
  const from = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000).toISOString();
  const to = new Date().toISOString();

  for (const tenantId of ['companya', 'companyb']) {
    console.log(`\n=== Tenant: ${tenantId} (${ITERATIONS} runs, ${WARMUP} warmup) ===`);
    await measure('summary', () => getUsageCostSummary(tenantId, { from, to }));
    for (const scope of ['daily', 'weekly', 'monthly']) {
      await measure(`history (${scope})`, () =>
        getUsageCostHistory(tenantId, { scope, from, to })
      );
    }

    const conn = await getTenantConnection(tenantId);
    const { UsageEvent } = getModels(conn);
    const explainResult = await UsageEvent.aggregate([
      { $match: { timestamp: { $gte: new Date(from), $lte: new Date(to) } } },
    ]).explain('executionStats');

    const execStats = explainResult.executionStats || explainResult.stages?.[0]?.$cursor?.executionStats;
    const queryPlanner = explainResult.queryPlanner || explainResult.stages?.[0]?.$cursor?.queryPlanner;

    const winningStage = extractStage(queryPlanner?.winningPlan);
    console.log('  Explain ($match):');
    console.log(`    winningPlan.stage : ${winningStage}`);
    console.log(`    nReturned         : ${execStats?.nReturned}`);
    console.log(`    totalDocsExamined : ${execStats?.totalDocsExamined}`);
    console.log(`    executionTimeMs   : ${execStats?.executionTimeMillis} ms`);
  }

  await mongoose.disconnect();
}

run().catch(async (err) => {
  console.error(err);
  await mongoose.disconnect();
  process.exit(1);
});
