const { signPayload } = require("../src/utils/rsa");

function signRequest(body = {}, timestamp = Date.now()) {
  const signature = signPayload({ timestamp, body });
  return {
    timestamp,
    signature,
    headers: {
      "X-Timestamp": String(timestamp),
      "X-Signature": signature,
    },
  };
}

module.exports = { signRequest };
