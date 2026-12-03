const { generateKeyPairSync } = require('crypto');
const { getKeys } = require('../src/config/keys');
const { signPayload, verifyPayload } = require('../src/utils/rsa');

describe('RS256 key management and sign/verify utils', () => {
  let originalPrivateKey;
  let originalPublicKey;
  let testPair;
  let otherPair;

  beforeAll(() => {
    testPair = generateKeyPairSync('rsa', {
      modulusLength: 2048,
      publicKeyEncoding: { type: 'spki', format: 'pem' },
      privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
    });
    otherPair = generateKeyPairSync('rsa', {
      modulusLength: 2048,
      publicKeyEncoding: { type: 'spki', format: 'pem' },
      privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
    });
  });

  beforeEach(() => {
    originalPrivateKey = process.env.RSA_PRIVATE_KEY;
    originalPublicKey = process.env.RSA_PUBLIC_KEY;
    process.env.RSA_PRIVATE_KEY = testPair.privateKey.replace(/\n/g, '\\n');
    process.env.RSA_PUBLIC_KEY = testPair.publicKey.replace(/\n/g, '\\n');
  });

  afterEach(() => {
    if (originalPrivateKey === undefined) delete process.env.RSA_PRIVATE_KEY;
    else process.env.RSA_PRIVATE_KEY = originalPrivateKey;

    if (originalPublicKey === undefined) delete process.env.RSA_PUBLIC_KEY;
    else process.env.RSA_PUBLIC_KEY = originalPublicKey;
  });

  test('valid signature verifies as true (even with reordered object keys)', () => {
    const payload = { tenantId: 't_123', amount: 500, currency: 'INR' };
    const reordered = { currency: 'INR', amount: 500, tenantId: 't_123' };

    const signature = signPayload(payload);
    expect(typeof signature).toBe('string');
    expect(verifyPayload(payload, signature)).toBe(true);
    expect(verifyPayload(reordered, signature)).toBe(true);
  });

  test('changing one field in the payload makes verification false', () => {
    const payload = { tenantId: 't_123', amount: 500, currency: 'INR' };
    const signature = signPayload(payload);

    const tamperedPayload = { ...payload, amount: 5000 };
    expect(verifyPayload(tamperedPayload, signature)).toBe(false);
  });

  test('tampered or random signature returns false without throwing', () => {
    const payload = { tenantId: 't_123', amount: 500 };
    const validSig = signPayload(payload);
    const tamperedSig = validSig.slice(0, -4) + 'AAAA';

    expect(() => verifyPayload(payload, tamperedSig)).not.toThrow();
    expect(verifyPayload(payload, tamperedSig)).toBe(false);
    expect(verifyPayload(payload, 'not-a-valid-base64-signature!!!')).toBe(false);
    expect(verifyPayload(payload, '')).toBe(false);
  });

  test('signature made with a different key pair returns false', () => {
    const payload = { tenantId: 't_123', amount: 500 };
    const signature = signPayload(payload);

    // Switch verification public key to a different key pair
    process.env.RSA_PUBLIC_KEY = otherPair.publicKey.replace(/\n/g, '\\n');
    expect(verifyPayload(payload, signature)).toBe(false);
  });

  test('missing public key throws a clear error', () => {
    delete process.env.RSA_PUBLIC_KEY;
    expect(() => getKeys()).toThrow('RSA_PUBLIC_KEY is not configured');
  });
});
