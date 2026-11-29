require("dotenv").config({ path: require("path").resolve(__dirname, "../.env") });
const { getTenantConnection } = require("../src/config/tenantConnection");
const { getUsageEventModel } = require("../src/models/usageEvent.model");

const TENANT_CONFIGS = [
  { tenantId: "companya", count: 550, unitMultiplier: 1 },
  { tenantId: "companyb", count: 320, unitMultiplier: 2.5 },
];

const SERVICES = [
  { serviceId: "api", unitPrice: 0.002, maxUnits: 500 },
  { serviceId: "storage", unitPrice: 0.05, maxUnits: 120 },
  { serviceId: "compute", unitPrice: 0.12, maxUnits: 60 },
];

const NINETY_DAYS_MS = 90 * 24 * 60 * 60 * 1000;

const buildEvents = (tenantId, count, unitMultiplier) => {
  const now = Date.now();
  const events = [];

  for (let i = 0; i < count; i++) {
    const svc = SERVICES[Math.floor(Math.random() * SERVICES.length)];
    const rawUnits = Math.ceil(Math.random() * svc.maxUnits * unitMultiplier);
    const units = Math.max(1, rawUnits);
    const cost = Number((units * svc.unitPrice).toFixed(6));
    const timestamp = new Date(now - Math.floor(Math.random() * NINETY_DAYS_MS));

    events.push({
      serviceId: svc.serviceId,
      units,
      unitPrice: svc.unitPrice,
      cost,
      timestamp,
      traceId: `seed-${tenantId}-${i + 1}-${Math.random().toString(36).slice(2, 8)}`,
    });
  }

  return events;
};

(async () => {
  let baseClient = null;
  try {
    for (const { tenantId, count, unitMultiplier } of TENANT_CONFIGS) {
      const conn = await getTenantConnection(tenantId);
      baseClient = conn.client;
      const UsageEvent = getUsageEventModel(conn);

      // Clear previous seed records if re-run so counts stay clean
      await UsageEvent.deleteMany({ traceId: { $regex: `^seed-${tenantId}-` } });

      const docs = buildEvents(tenantId, count, unitMultiplier);
      await UsageEvent.insertMany(docs);
      await UsageEvent.syncIndexes();

      const total = await UsageEvent.countDocuments();
      const indexes = await UsageEvent.collection.indexes();
      console.log(
        `[${tenantId}] Seeded ${docs.length} events (total in DB: ${total}). Indexes: ${indexes
          .map((idx) => idx.name)
          .join(", ")}`
      );
    }
  } catch (err) {
    console.error("Seed failed:", err);
    process.exitCode = 1;
  } finally {
    if (baseClient) {
      await baseClient.close();
    }
  }
})();
