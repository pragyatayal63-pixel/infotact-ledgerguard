const { verifyPayload } = require("../utils/rsa");

const MAX_SKEW_MS = 5 * 60 * 1000; // 5-minute window against replayed requests
const WRITE_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);

function verifySignature(req, res, next) {
  if (!WRITE_METHODS.has(req.method)) return next();

  const signature = req.get("X-Signature");
  const rawTimestamp = req.get("X-Timestamp");
  const timestamp = Number(rawTimestamp);

  if (!signature || !rawTimestamp || !Number.isFinite(timestamp)) {
    return res.status(401).json({
      success: false,
      error: { code: "UNAUTHORIZED", message: "Unauthorized" },
    });
  }

  if (Math.abs(Date.now() - timestamp) > MAX_SKEW_MS) {
    return res.status(401).json({
      success: false,
      error: { code: "UNAUTHORIZED", message: "Unauthorized" },
    });
  }

  if (!verifyPayload({ timestamp, body: req.body }, signature)) {
    return res.status(401).json({
      success: false,
      error: { code: "UNAUTHORIZED", message: "Unauthorized" },
    });
  }

  return next();
}

module.exports = { verifySignature };
