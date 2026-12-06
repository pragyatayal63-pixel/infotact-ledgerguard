require("dotenv").config();
const { validateEnv } = require("./src/config/env");
const { getKeys } = require("./src/config/keys");

// Fail fast at startup if required env vars or RS256 keys are missing
validateEnv();
getKeys();

const app = require("./src/app");

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log(`LedgerGuard server running on port ${PORT}`);
});
