const { AsyncLocalStorage } = require('async_hooks');
const { randomUUID } = require('crypto');
const logger = require('../utils/logger');

const als = new AsyncLocalStorage();

function traceId(req, res, next) {
  const id = req.get('X-Trace-Id') || randomUUID();
  res.set('X-Trace-Id', id);

  als.run({ traceId: id }, () => {
    const start = Date.now();
    res.on('finish', () => {
      logger.info(
        {
          traceId: id,
          tenantId: req.tenantId,
          method: req.method,
          path: req.originalUrl.split('?')[0],
          status: res.statusCode,
          ms: Date.now() - start,
        },
        'request completed'
      );
    });
    next();
  });
}

const getTraceId = () => als.getStore()?.traceId;

module.exports = { traceId, getTraceId };
