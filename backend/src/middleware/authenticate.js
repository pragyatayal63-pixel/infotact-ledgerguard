const { verifyToken } = require("../utils/jwt");
const { httpError } = require("../utils/httpError");
const logger = require("../utils/logger");
const { getTraceId } = require("./traceId");

// API gateway: every protected request must carry a valid RS256 JWT
const authenticate = (req, res, next) => {
  try {
    const [scheme, token] = (req.header("Authorization") || "").split(" ");
    if (scheme !== "Bearer" || !token) {
      logger.warn({ traceId: getTraceId(), reason: "missing_or_invalid_scheme" }, "auth failed");
      throw httpError(401, "UNAUTHORIZED", "Unauthorized");
    }

    let payload;
    try {
      payload = verifyToken(token);
    } catch {
      logger.warn({ traceId: getTraceId(), reason: "invalid_token" }, "auth failed");
      throw httpError(401, "UNAUTHORIZED", "Unauthorized");
    }

    if (!payload || !payload.tenantId || !/^[a-z0-9_-]{2,30}$/.test(payload.tenantId)) {
      logger.warn({ traceId: getTraceId(), reason: "invalid_tenant_claim" }, "auth failed");
      throw httpError(401, "UNAUTHORIZED", "Unauthorized");
    }

    // Tenant comes strictly from verified RS256 token claims
    req.user = { id: payload.sub, role: payload.role, tenantId: payload.tenantId };
    req.tenantId = payload.tenantId;

    logger.info(
      { traceId: getTraceId(), userId: payload.sub, tenantId: payload.tenantId, role: payload.role },
      "auth succeeded"
    );
    return next();
  } catch (err) {
    return next(err);
  }
};

module.exports = authenticate;
