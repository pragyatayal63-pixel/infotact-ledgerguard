# LedgerGuard - 5-Minute Review Demo Script

Start the backend server from `backend/`:
```bash
npm start
```
Keep the terminal visible so reviewers can observe structured Pino JSON logs sharing the same `traceId`.

---

### 1. Tenant Isolation (1 min)
1. Log in as **Company A** (`POST /api/auth/login`) to obtain `TOKEN_A`, and as **Company B** to obtain `TOKEN_B`.
2. Create a credit transaction on Company A's account (`POST /api/transactions` with `Authorization: Bearer <TOKEN_A>` and valid `X-Signature`).
3. Attempt to read Company A's account balance using `TOKEN_B` (`GET /api/transactions/balance/<accA>`).
4. **Expected result:** `404 ACCOUNT_NOT_FOUND` because `tenantId` routes to Company B's separate MongoDB database.

### 2. Idempotency & Distributed Locking (1 min)
1. Send a `POST /api/transactions` coll with `eventId: "demo-evt-001"` and `amount: 500`.
2. **Expected result (1st call):** `201 Created`, balance increases by `500`.
3. Replay the exact same request with `eventId: "demo-evt-001"`.
4. **Expected result (2nd call):** `200 OK` with `idempotentReplay: true` (or `409 REQUEST_IN_PROGRESS` if concurrent), and the account balance increases **only once**.

### 3. ACID Atomicity & Rollback (1 min)
1. Check the current balance via `GET /api/transactions/balance/<accA>`.
2. Send a `POST /api/transactions` request with `simulateFailure: true` (enabled in `development` mode).
3. **Expected result:** `500 SIMULATED_FAILURE`, log entry `"transaction rolled back"`, and a follow-up balance check confirms the balance is unchanged.

### 4. Multi-Scope Usage Cost Analytics (1 min)
1. Query overall usage cost: `GET /api/analytics/usage-cost?from=2026-11-01T00:00:00Z&to=2026-12-07T00:00:00Z`.
2. Query time-bucketed breakdowns by passing `scope=hourly`, `scope=daily`, or `scope=monthly` with `timezone=Asia/Kolkata`.
3. **Expected result:** `200 OK` returning tenant-isolated cost totals and buckets in `~31-38 ms`.

### 5. Rejected Unsigned / Tampered Request + Trace ID (1 min)
1. Send a `POST /api/transactions` with a valid JWT but **omit X-Signature** (or alter `amount` after signing).
2. **Expected result:** `401 Unauthorized` with an `X-Trace-Id` response header; matching `traceId` appears in Pino logs with `[REDACTED]` credentials.
