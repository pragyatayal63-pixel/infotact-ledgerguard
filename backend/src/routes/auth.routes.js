const express = require("express");
const rateLimit = require("express-rate-limit");
const { register, login } = require("../controllers/auth.controller");

const router = express.Router();

const loginLimiter = rateLimit({
  windowMs: 60_000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    error: {
      code: "RATE_LIMIT_EXCEEDED",
      message: "Too many login attempts, please try again after a minute",
    },
  },
});

router.post("/register", register);
router.post("/login", loginLimiter, login);

module.exports = router;
