const { getTenantConnection } = require('../config/tenantConnection');
const { getModels } = require('../models');

const parseDate = (value, fallback) => {
  if (value === undefined || value === null) return fallback;
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) throw new Error('Invalid date');
  return d;
};

async function getUsageCostSummary(tenantId, { from, to } = {}) {
  const end = parseDate(to, new Date());
  const start = parseDate(from, new Date(end.getTime() - 24 * 60 * 60 * 1000));
  if (start > end) throw new Error('"from" must be before "to"');

  const conn = await getTenantConnection(tenantId);
  const { UsageEvent } = getModels(conn);

  const [result] = await UsageEvent.aggregate([
    { $match: { timestamp: { $gte: start, $lte: end } } },
    {
      $facet: {
        total: [
          {
            $group: {
              _id: null,
              totalCost: { $sum: '$cost' },
              totalUnits: { $sum: '$units' },
              eventCount: { $sum: 1 },
            },
          },
        ],
        byService: [
          {
            $group: {
              _id: '$serviceId',
              cost: { $sum: '$cost' },
              units: { $sum: '$units' },
              events: { $sum: 1 },
            },
          },
          { $sort: { cost: -1 } },
        ],
      },
    },
  ]);

  const total = result.total[0] || { totalCost: 0, totalUnits: 0, eventCount: 0 };

  return {
    from: start,
    to: end,
    totalCost: Math.round(total.totalCost * 100) / 100,
    totalUnits: total.totalUnits,
    eventCount: total.eventCount,
    byService: result.byService.map((s) => ({
      serviceId: s._id,
      cost: Math.round(s.cost * 100) / 100,
      units: s.units,
      events: s.events,
    })),
  };
}

module.exports = { getUsageCostSummary };
