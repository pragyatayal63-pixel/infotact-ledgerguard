const { Schema } = require("mongoose");

const usageEventSchema = new Schema(
  {
    serviceId: { type: String, required: true, trim: true },
    units: { type: Number, required: true, min: 0 },
    unitPrice: { type: Number, required: true, min: 0 },
    cost: { type: Number, required: true, min: 0 },
    timestamp: { type: Date, required: true, default: Date.now },
    traceId: { type: String, trim: true },
  },
  { versionKey: false }
);

// Cost is always computed server-side, never trusted from the client
usageEventSchema.pre("validate", function () {
  this.cost = Number((this.units * this.unitPrice).toFixed(6));
});

// Indexes (no tenantId: each tenant has its own database)
usageEventSchema.index({ timestamp: -1 });
usageEventSchema.index({ serviceId: 1, timestamp: -1 });

// Helper to register on the tenant's own connection, not the default mongoose one
const getUsageEventModel = (conn) =>
  conn.models.UsageEvent || conn.model("UsageEvent", usageEventSchema);

module.exports = { usageEventSchema, getUsageEventModel };
