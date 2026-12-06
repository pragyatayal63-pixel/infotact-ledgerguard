const crypto = require('crypto');
const redis = require('../config/redis');
const logger = require('../src/utils/logger');
const { getTraceId } = require('../src/middleware/traceId');

const RELEASE_LOCK_SCRIPT = `
  if redis.call("get", KEYS[1]) == ARGV[1] then
    return redis.call("del", KEYS[1])
  else
    return 0
  end
`;

async function acquireLock(resourceKey, ttlMs = 10000, retryCount = 5, retryDelayMs = 100) {
  const lockKey = `lock:${resourceKey}`;
  const token = crypto.randomUUID();

  for (let attempt = 0; attempt <= retryCount; attempt++) {
    const result = await redis.set(lockKey, token, 'PX', ttlMs, 'NX');
    if (result === 'OK') {
      logger.info({ traceId: getTraceId(), resourceKey, attempt }, 'lock acquired');
      return token;
    }
    if (attempt < retryCount) {
      await new Promise((resolve) => setTimeout(resolve, retryDelayMs));
    }
  }

  logger.warn({ traceId: getTraceId(), resourceKey }, 'lock acquisition failed');
  return null;
}

async function releaseLock(resourceKey, token) {
  const lockKey = `lock:${resourceKey}`;
  const released = await redis.eval(RELEASE_LOCK_SCRIPT, 1, lockKey, token);
  return released === 1;
}

async function withLock(resourceKey, fn, options = {}) {
  const { ttlMs = 10000, retryCount = 5, retryDelayMs = 100 } = options;
  const token = await acquireLock(resourceKey, ttlMs, retryCount, retryDelayMs);

  if (!token) {
    const err = new Error("Another request for this event is in progress. Please retry.");
    err.statusCode = 409;
    err.code = "REQUEST_IN_PROGRESS";
    throw err;
  }

  try {
    return await fn();
  } finally {
    await releaseLock(resourceKey, token);
  }
}

module.exports = {
  acquireLock,
  releaseLock,
  withLock,
};
