const { verifyToken } = require("../utils/jwt");
const { httpError } = require("../utils/httpError");

// API gateway: every protected request must carry a valid RS256 JWT
const authenticate = (req, res, next) => {
  try {
    const [scheme, token] = (req.header("Authorization") || "").split(" ");
    if (scheme !== "Bearer" || !token) {
      throw httpError(401, "UNAUTHORIZED", "Unauthorized");
    }

    let payload;
    try {
      payload = verifyToken(token);
    } catch {
      throw httpError(401, "UNAUTHORIZED", "Unauthorized");
    }

    if (!payload || !payload.tenantId || !/^[a-z0-9_-]{2,30}$/.test(payload.tenantId)) {
      throw httpError(401, "UNAUTHORIZED", "Unauthorized");
    }

    // Tenant comes strictly from verified RS256 token claims
    req.user = { id: payload.sub, role: payload.role, tenantId: payload.tenantId };
    req.tenantId = payload.tenantId;
    return next();
  } catch (err) {
    return next(err);
  }
};

module.exports = authenticate;
