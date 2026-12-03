require("dotenv").config();
const { getKeys } = require("./src/config/keys");

// Fail fast at startup if RS256 public key is missing
getKeys();

const app = require("./src/app");

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log(`LedgerGuard server running on port ${PORT}`);
});
