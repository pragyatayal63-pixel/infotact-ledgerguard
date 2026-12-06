const { getUsageCostSummary, getUsageCostHistory } = require('../services/analytics.service');
const logger = require('../utils/logger');
const { getTraceId } = require('../middleware/traceId');

const BAD_INPUT = /Invalid|must be before|time zone|timezone/i;

async function usageCost(req, res) {
  try {
    const tenantId = req.tenantId;
    const { scope, from, to, timezone } = req.query;
    logger.info(
      { traceId: getTraceId(), tenantId, scope: scope || 'summary' },
      'analytics query started'
    );
    const data = scope
      ? await getUsageCostHistory(tenantId, { scope, from, to, timezone })
      : await getUsageCostSummary(tenantId, { from, to });
    return res.json(data);
  } catch (err) {
    if (BAD_INPUT.test(err.message)) return res.status(400).json({ error: err.message });
    logger.error({ traceId: getTraceId(), err: err.message }, 'analytics query failed');
    return res.status(500).json({ error: 'Failed to compute usage cost' });
  }
}

module.exports = { usageCost };
