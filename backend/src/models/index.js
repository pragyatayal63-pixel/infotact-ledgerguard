const accountSchema = require("./account.model");
const transactionSchema = require("./transaction.model");
const ledgerEntrySchema = require("./ledgerEntry.model");
const { usageEventSchema } = require("./usageEvent.model");

// conn is the tenant's own database connection
const getModels = (conn) => ({
  Account: conn.models.Account || conn.model("Account", accountSchema),
  Transaction: conn.models.Transaction || conn.model("Transaction", transactionSchema),
  LedgerEntry: conn.models.LedgerEntry || conn.model("LedgerEntry", ledgerEntrySchema),
  UsageEvent: conn.models.UsageEvent || conn.model("UsageEvent", usageEventSchema),
});

module.exports = { getModels };
