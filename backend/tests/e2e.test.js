require("dotenv").config();
const request = require("supertest");
const mongoose = require("mongoose");
const redis = require("../config/redis");
const { getTenantConnection } = require("../src/config/tenantConnection");
const { getModels } = require("../src/models");
const app = require("../src/app");
const { signToken } = require("../src/utils/jwt");
const { signRequest } = require("../scripts/signRequest");

describe("LedgerGuard End-to-End Review Suite", () => {
  const tokenA = signToken({ sub: "e2e-user-a", role: "admin", tenantId: "companya" });
  const tokenB = signToken({ sub: "e2e-user-b", role: "admin", tenantId: "companyb" });

  const ts = Date.now();
  const accA = `e2e_acc_a_${ts}`;
  const accB = `e2e_acc_b_${ts}`;
  const eventsA = [];
  const eventsB = [];

  beforeAll(async () => {
    const connA = await getTenantConnection("companya");
    const { Account: AccountA } = getModels(connA);
    await AccountA.create({
      accountId: accA,
      ownerName: "Company A Operating",
      balance: 5000,
      currency: "INR",
    });

    const connB = await getTenantConnection("companyb");
    const { Account: AccountB } = getModels(connB);
    await AccountB.create({
      accountId: accB,
      ownerName: "Company B Operating",
      balance: 8000,
      currency: "INR",
    });
  });

  afterAll(async () => {
    try {
      const connA = await getTenantConnection("companya");
      const { Account: AccountA, Transaction: TxA, LedgerEntry: LedgerA } = getModels(connA);
      await LedgerA.deleteMany({ eventId: { $in: eventsA } });
      await TxA.deleteMany({ eventId: { $in: eventsA } });
      await AccountA.deleteOne({ accountId: accA });

      const connB = await getTenantConnection("companyb");
      const { Account: AccountB, Transaction: TxB, LedgerEntry: LedgerB } = getModels(connB);
      await LedgerB.deleteMany({ eventId: { $in: eventsB } });
      await TxB.deleteMany({ eventId: { $in: eventsB } });
      await AccountB.deleteOne({ accountId: accB });
    } finally {
      await mongoose.disconnect();
      await redis.quit();
    }
  });

  test("1. Isolation: Company A and Company B cannot see each other's data through the API", async () => {
    const evtA = `e2e_iso_a_${ts}`;
    const evtB = `e2e_iso_b_${ts}`;
    eventsA.push(evtA);
    eventsB.push(evtB);

    const bodyA = { eventId: evtA, accountId: accA, type: "credit", amount: 500, currency: "INR" };
    const resCreateA = await request(app)
      .post("/api/transactions")
      .set("Authorization", `Bearer ${tokenA}`)
      .set(signRequest(bodyA).headers)
      .send(bodyA);
    expect(resCreateA.status).toBe(201);

    const bodyB = { eventId: evtB, accountId: accB, type: "credit", amount: 700, currency: "INR" };
    const resCreateB = await request(app)
      .post("/api/transactions")
      .set("Authorization", `Bearer ${tokenB}`)
      .set(signRequest(bodyB).headers)
      .send(bodyB);
    expect(resCreateB.status).toBe(201);

    // Cross-tenant reads fail with 404 (separate tenant DBs)
    const crossReadA = await request(app)
      .get(`/api/transactions/balance/${accB}`)
      .set("Authorization", `Bearer ${tokenA}`);
    expect(crossReadA.status).toBe(404);

    const crossReadB = await request(app)
      .get(`/api/transactions/balance/${accA}`)
      .set("Authorization", `Bearer ${tokenB}`);
    expect(crossReadB.status).toBe(404);

    // Transaction list for Company A never contains Company B's eventId
    const listA = await request(app)
      .get("/api/transactions")
      .set("Authorization", `Bearer ${tokenA}`);
    expect(listA.status).toBe(200);
    const idsInA = listA.body.data.transactions.map((t) => t.eventId);
    expect(idsInA).toContain(evtA);
    expect(idsInA).not.toContain(evtB);
  });

  test("2. Atomicity: forced failure mid-transaction rolls back completely and leaves balance unchanged", async () => {
    const beforeRes = await request(app)
      .get(`/api/transactions/balance/${accA}`)
      .set("Authorization", `Bearer ${tokenA}`);
    const balanceBefore = beforeRes.body.data.balance;

    const failEvt = `e2e_fail_${ts}`;
    eventsA.push(failEvt);

    const body = {
      eventId: failEvt,
      accountId: accA,
      type: "debit",
      amount: 1000,
      currency: "INR",
      simulateFailure: true,
    };

    const failRes = await request(app)
      .post("/api/transactions")
      .set("Authorization", `Bearer ${tokenA}`)
      .set(signRequest(body).headers)
      .send(body);
    expect(failRes.status).toBe(500);

    const afterRes = await request(app)
      .get(`/api/transactions/balance/${accA}`)
      .set("Authorization", `Bearer ${tokenA}`);
    expect(afterRes.body.data.balance).toBe(balanceBefore);
  });

  test("3. Idempotency: sending the same eventId twice applies the balance change only once", async () => {
    const beforeRes = await request(app)
      .get(`/api/transactions/balance/${accA}`)
      .set("Authorization", `Bearer ${tokenA}`);
    const balanceBefore = beforeRes.body.data.balance;

    const idemEvt = `e2e_idem_${ts}`;
    eventsA.push(idemEvt);

    const body = {
      eventId: idemEvt,
      accountId: accA,
      type: "credit",
      amount: 300,
      currency: "INR",
    };

    const first = await request(app)
      .post("/api/transactions")
      .set("Authorization", `Bearer ${tokenA}`)
      .set(signRequest(body).headers)
      .send(body);
    expect(first.status).toBe(201);

    const second = await request(app)
      .post("/api/transactions")
      .set("Authorization", `Bearer ${tokenA}`)
      .set(signRequest(body).headers)
      .send(body);
    expect([200, 409]).toContain(second.status);
    if (second.status === 200) {
      expect(second.body.idempotentReplay).toBe(true);
    }

    const afterRes = await request(app)
      .get(`/api/transactions/balance/${accA}`)
      .set("Authorization", `Bearer ${tokenA}`);
    expect(afterRes.body.data.balance).toBe(balanceBefore + 300);
  });

  test("4. Signed payloads: missing signature or tampered body returns 401", async () => {
    const body = {
      eventId: `e2e_sig_${ts}`,
      accountId: accA,
      type: "credit",
      amount: 100,
      currency: "INR",
    };

    const missingSig = await request(app)
      .post("/api/transactions")
      .set("Authorization", `Bearer ${tokenA}`)
      .send(body);
    expect(missingSig.status).toBe(401);

    const { headers } = signRequest(body);
    const tampered = await request(app)
      .post("/api/transactions")
      .set("Authorization", `Bearer ${tokenA}`)
      .set(headers)
      .send({ ...body, amount: 50000 });
    expect(tampered.status).toBe(401);
  });

  test("5. Trace ID: every response carries X-Trace-Id and echoes caller trace IDs", async () => {
    const resAuto = await request(app).get("/health");
    expect(resAuto.status).toBe(200);
    expect(resAuto.headers["x-trace-id"]).toBeTruthy();

    const customTraceId = `trace-review-${ts}`;
    const resCustom = await request(app)
      .get("/health")
      .set("X-Trace-Id", customTraceId);
    expect(resCustom.headers["x-trace-id"]).toBe(customTraceId);
  });
});
