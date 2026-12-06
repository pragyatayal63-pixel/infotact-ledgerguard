const pino = require('pino');

module.exports = pino({
  level: process.env.LOG_LEVEL || 'info',
  redact: {
    paths: [
      'req.headers.authorization',
      'req.headers["x-signature"]',
      'body.password',
      'body.token',
      '*.privateKey',
      '*.signature',
    ],
    censor: '[REDACTED]',
  },
});
