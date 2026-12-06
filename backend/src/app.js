const express = require("express");
const helmet = require("helmet");
const cors = require("cors");
const rateLimit = require("express-rate-limit");
const { traceId } = require("./middleware/traceId");
const healthRoutes = require("./routes/health.routes");
const authRoutes = require("./routes/auth.routes");
const transactionRoutes = require("./routes/transaction.routes");
const analyticsRoutes = require("./routes/analytics.routes");
const authenticate = require("./middleware/authenticate");
const { verifySignature } = require("./middleware/verifySignature");
const { notFound, errorHandler } = require("./middleware/errorHandler");

const app = express();

app.disable("x-powered-by");

// Mount traceId first so rejected requests are traced too
app.use(traceId);
app.use(helmet());

const allowedOrigins = (
  process.env.CORS_ORIGINS ||
  process.env.CORS_ORIGIN ||
  "http://localhost:5173"
)
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean);

app.use(
  cors({
    origin: allowedOrigins,
  })
);

app.use(
  "/api",
  rateLimit({
    windowMs: 60_000,
    limit: 100,
    standardHeaders: true,
    legacyHeaders: false,
  })
);

app.use(express.json({ limit: "100kb" }));

// Public routes (no token or signature required, does not touch tenant DBs)
app.use("/health", healthRoutes);
app.use("/api/health", healthRoutes);
app.use("/api/auth", authRoutes);

// Protected routes: express.json() -> authenticate -> verifySignature
app.use("/api/transactions", authenticate, verifySignature, transactionRoutes);
app.use("/api/analytics", authenticate, verifySignature, analyticsRoutes);

// These two must stay last
app.use(notFound);
app.use(errorHandler);

module.exports = app;
