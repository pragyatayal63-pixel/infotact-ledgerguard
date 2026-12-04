const express = require("express");
const tenantMiddleware = require("../middleware/tenant");
const { createTransaction } = require("../controllers/transaction.controller");
const { getBalance, listTransactions } = require("../controllers/query.controller");

const router = express.Router();

// Gateway (authenticate + verifySignature) already ran in app.js; now attach tenant DB
router.use(tenantMiddleware);

router.post("/", createTransaction);
router.get("/", listTransactions);
router.get("/balance/:accountId", getBalance);

module.exports = router;
