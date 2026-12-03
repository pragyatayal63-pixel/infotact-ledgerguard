const crypto = require('crypto');
const { getKeys } = require('../config/keys');

const sortKeys = (value) => {
  if (Array.isArray(value)) {
    return value.map(sortKeys);
  }
  if (value !== null && typeof value === 'object') {
    return Object.keys(value)
      .sort()
      .reduce((acc, key) => {
        acc[key] = sortKeys(value[key]);
        return acc;
      }, {});
  }
  return value;
};

const canonicalize = (payload) => JSON.stringify(sortKeys(payload));

function signPayload(payload) {
  const { privateKey } = getKeys();
  if (!privateKey) {
    throw new Error('RSA_PRIVATE_KEY is not configured');
  }
  const signer = crypto.createSign('RSA-SHA256');
  signer.update(canonicalize(payload));
  return signer.sign(privateKey, 'base64');
}

function verifyPayload(payload, signature) {
  try {
    const { publicKey } = getKeys();
    const verifier = crypto.createVerify('RSA-SHA256');
    verifier.update(canonicalize(payload));
    return verifier.verify(publicKey, signature, 'base64');
  } catch {
    return false; // malformed signature must fail closed
  }
}

module.exports = { signPayload, verifyPayload, canonicalize };
