require("dotenv").config();
const request = require("supertest");
const { generateKeyPairSync } = require("crypto");
const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");
const redis = require("../config/redis");
const { getTenantConnection } = require("../src/config/tenantConnection");
const { getModels } = require("../src/models");
const app = require("../src/app");
const { getKeys } = require("../src/config/keys");
const { signToken } = require("../src/utils/jwt");
const { signRequest } = require("../scripts/signRequest");

describe("RS256 Endpoint Validation & Payload Signature Security", () => {
  const tokenA = signToken({ sub: "sec-user-a", role: "admin", tenantId: "companya" });
  const tokenB = signToken({ sub: "sec-user-b", role: "admin", tenantId: "companyb" });
  const testAccountId = `sec_acc_${Date.now()}`;
  const createdEventIds = [];

  beforeAll(async () => {
    const conn = await getTenantConnection("companya");
    const { Account } = getModels(conn);
    await Account.create({
      accountId: testAccountId,
      ownerName: "Security Test Account",
      balance: 10000,
      currency: "INR",
    });
  });

  afterAll(async () => {
    try {
      const conn = await getTenantConnection("companya");
      const { Account, Transaction, LedgerEntry } = getModels(conn);
      await LedgerEntry.deleteMany({ eventId: { $in: createdEventIds } });
      await Transaction.deleteMany({ eventId: { $in: createdEventIds } });
      await Account.deleteOne({ accountId: testAccountId });
    } finally {
      await mongoose.disconnect();
      await redis.quit();
    }
  });

  test("1. No token -> 401", async () => {
    const res = await request(app).get("/api/transactions");
    expect(res.status).toBe(401);
  });

  test("2. Token signed with the wrong RSA key -> 401", async () => {
    const { privateKey: wrongPrivateKey } = generateKeyPairSync("rsa", {
      modulusLength: 2048,
      publicKeyEncoding: { type: "spki", format: "pem" },
      privateKeyEncoding: { type: "pkcs8", format: "pem" },
    });

    const wrongKeyToken = jwt.sign(
      { sub: "sec-user-a", role: "admin", tenantId: "companya" },
      wrongPrivateKey,
      { algorithm: "RS256", expiresIn: "15m" }
    );

    const res = await request(app)
      .get("/api/transactions")
      .set("Authorization", `Bearer ${wrongKeyToken}`);

    expect(res.status).toBe(401);
  });

  test("3a. HS256 token signed with public key -> 401", async () => {
    const { publicKey } = getKeys();
    const hs256Token = jwt.sign(
      { sub: "sec-user-a", role: "admin", tenantId: "companya" },
      publicKey,
      { algorithm: "HS256", expiresIn: "15m" }
    );

    const res = await request(app)
      .get("/api/transactions")
      .set("Authorization", `Bearer ${hs256Token}`);

    expect(res.status).toBe(401);
  });

  test("3b. Unsigned alg: none token -> 401", async () => {
    const header = Buffer.from(JSON.stringify({ alg: "none", typ: "JWT" })).toString("base64url");
    const payload = Buffer.from(
      JSON.stringify({ sub: "sec-user-a", role: "admin", tenantId: "companya" })
    ).toString("base64url");
    const noneToken = `${header}.${payload}.`;

    const res = await request(app)
      .get("/api/transactions")
      .set("Authorization", `Bearer ${noneToken}`);

    expect(res.status).toBe(401);
  });

  test("4. Valid token with POST and no X-Signature -> 401", async () => {
    const body = {
      eventId: `evt_nosig_${Date.now()}`,
      accountId: testAccountId,
      type: "credit",
      amount: 100,
      currency: "INR",
    };

    const res = await request(app)
      .post("/api/transactions")
      .set("Authorization", `Bearer ${tokenA}`)
      .send(body);

    expect(res.status).toBe(401);
  });

  test("5. Valid token with tampered body (signature for different body) -> 401", async () => {
    const originalBody = {
      eventId: `evt_tamper_${Date.now()}`,
      accountId: testAccountId,
      type: "credit",
      amount: 100,
      currency: "INR",
    };
    const { headers } = signRequest(originalBody);
    const tamperedBody = { ...originalBody, amount: 999999 };

    const res = await request(app)
      .post("/api/transactions")
      .set("Authorization", `Bearer ${tokenA}`)
      .set(headers)
      .send(tamperedBody);

    expect(res.status).toBe(401);
  });

  test("6. Timestamp older than 5 minutes -> 401", async () => {
    const body = {
      eventId: `evt_expired_${Date.now()}`,
      accountId: testAccountId,
      type: "credit",
      amount: 100,
      currency: "INR",
    };
    const sixMinutesAgo = Date.now() - 6 * 60 * 1000;
    const { headers } = signRequest(body, sixMinutesAgo);

    const res = await request(app)
      .post("/api/transactions")
      .set("Authorization", `Bearer ${tokenA}`)
      .set(headers)
      .send(body);

    expect(res.status).toBe(401);
  });

  test("7. Valid token with correct fresh signature -> 201 success", async () => {
    const eventId = `evt_valid_${Date.now()}`;
    createdEventIds.push(eventId);

    const body = {
      eventId,
      accountId: testAccountId,
      type: "credit",
      amount: 250,
      currency: "INR",
    };
    const { headers } = signRequest(body);

    const res = await request(app)
      .post("/api/transactions")
      .set("Authorization", `Bearer ${tokenA}`)
      .set(headers)
      .send(body);

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
  });

  test("8. GET requests with valid token work without signature", async () => {
    const res = await request(app)
      .get(`/api/transactions/balance/${testAccountId}`)
      .set("Authorization", `Bearer ${tokenA}`);

    expect(res.status).toBe(200);
  });

  test("9. Tenant A token cannot read Tenant B data through secured chain", async () => {
    const resBOnA = await request(app)
      .get(`/api/transactions/balance/${testAccountId}`)
      .set("Authorization", `Bearer ${tokenB}`);

    expect(resBOnA.status).toBe(404);

    const from = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000).toISOString();
    const to = new Date().toISOString();

    const resA = await request(app)
      .get("/api/analytics/usage-cost")
      .query({ from, to })
      .set("Authorization", `Bearer ${tokenA}`);

    const resB = await request(app)
      .get("/api/analytics/usage-cost")
      .query({ from, to })
      .set("Authorization", `Bearer ${tokenB}`);

    expect(resA.status).toBe(200);
    expect(resB.status).toBe(200);
    expect(resB.body.totalCost).not.toBe(resA.body.totalCost);
  });
});
