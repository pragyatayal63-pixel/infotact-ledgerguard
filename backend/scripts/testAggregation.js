require('dotenv').config({ path: require('path').resolve(__dirname, '../.env') });
const assert = require('assert');
const { getUsageCostSummary } = require('../src/services/analytics.service');
const { getTenantConnection } = require('../src/config/tenantConnection');
const { getModels } = require('../src/models');

async function verifyTenant(tenantId) {
  console.log(`\n--- Testing tenant: ${tenantId} ---`);
  const now = new Date();
  const ninetyDaysAgo = new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000);

  // 1. Run aggregation
  const summary = await getUsageCostSummary(tenantId, { from: ninetyDaysAgo, to: now });
  console.log('Aggregation Result:', JSON.stringify(summary, null, 2));

  // 2. Manual sum verification
  const conn = await getTenantConnection(tenantId);
  const { UsageEvent } = getModels(conn);
  const events = await UsageEvent.find({
    timestamp: { $gte: ninetyDaysAgo, $lte: now },
  }).lean();

  const rawSum = events.reduce((acc, ev) => acc + (ev.cost || 0), 0);
  const manualTotal = Math.round(rawSum * 100) / 100;

  assert.strictEqual(
    summary.totalCost,
    manualTotal,
    `Mismatch for ${tenantId}: expected ${manualTotal}, got ${summary.totalCost}`
  );
  console.log(`PASS: Aggregation total (${summary.totalCost}) matches manual sum (${manualTotal})`);

  // 3. Empty range (2020) check
  const emptySummary = await getUsageCostSummary(tenantId, {
    from: new Date('2020-01-01T00:00:00Z'),
    to: new Date('2020-01-02T00:00:00Z'),
  });
  assert.strictEqual(emptySummary.totalCost, 0, 'Expected 0 cost for 2020 range');
  assert.strictEqual(emptySummary.eventCount, 0, 'Expected 0 events for 2020 range');
  console.log('PASS: Empty 2020 date range returned zeros');

  // 4. Invalid date check
  let threwError = false;
  try {
    await getUsageCostSummary(tenantId, { from: 'not-a-valid-date' });
  } catch (err) {
    threwError = true;
  }
  assert.strictEqual(threwError, true, 'Expected invalid date to throw an error');
  console.log('PASS: Invalid date threw error as expected');

  return summary.totalCost;
}

async function run() {
  try {
    const totalA = await verifyTenant('companya');
    const totalB = await verifyTenant('companyb');

    assert.notStrictEqual(totalA, totalB, 'Expected companya and companyb to have different totals');
    console.log(`\nALL CHECKS PASSED! (companya: ${totalA}, companyb: ${totalB})`);
    process.exit(0);
  } catch (err) {
    console.error('\nTEST FAILED:', err);
    process.exit(1);
  }
}

run();
