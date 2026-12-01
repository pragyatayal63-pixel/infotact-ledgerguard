const router = require('express').Router();
const authenticate = require('../middleware/authenticate');
const { usageCost } = require('../controllers/analytics.controller');

router.use(authenticate);
router.get('/usage-cost', usageCost);

module.exports = router;
