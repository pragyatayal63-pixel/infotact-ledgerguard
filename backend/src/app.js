const express = require("express");
const cors = require("cors");
const { traceId } = require("./middleware/traceId");
const healthRoutes = require("./routes/health.routes");
const authRoutes = require("./routes/auth.routes");
const transactionRoutes = require("./routes/transaction.routes");
const analyticsRoutes = require("./routes/analytics.routes");
const authenticate = require("./middleware/authenticate");
const { verifySignature } = require("./middleware/verifySignature");
const { notFound, errorHandler } = require("./middleware/errorHandler");

const app = express();

// Mount traceId first so rejected requests are traced too
app.use(traceId);

app.use(
  cors({
    origin: (process.env.CORS_ORIGIN || "http://localhost:5173")
      .split(",")
      .map((s) => s.trim()),
  })
);

app.use(express.json());

// Public routes (no token or signature required)
app.use("/api/health", healthRoutes);
app.use("/api/auth", authRoutes);

// Protected routes: express.json() -> authenticate -> verifySignature
app.use("/api/transactions", authenticate, verifySignature, transactionRoutes);
app.use("/api/analytics", authenticate, verifySignature, analyticsRoutes);

// These two must stay last
app.use(notFound);
app.use(errorHandler);

module.exports = app;
