const router = require("express").Router();
const { usageCost } = require("../controllers/analytics.controller");

router.get("/usage-cost", usageCost);

module.exports = router;
