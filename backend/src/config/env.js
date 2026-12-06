const REQUIRED_ENV_VARS = [
  "MONGO_URI",
  "REDIS_URL",
  "RSA_PUBLIC_KEY",
  "RSA_PRIVATE_KEY",
];

function validateEnv() {
  const missing = REQUIRED_ENV_VARS.filter(
    (key) => !process.env[key] || !String(process.env[key]).trim()
  );

  if (missing.length > 0) {
    throw new Error(
      `Missing required environment variables: ${missing.join(", ")}`
    );
  }
}

module.exports = { validateEnv, REQUIRED_ENV_VARS };
