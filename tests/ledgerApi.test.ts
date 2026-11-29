import { describe, it, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs';
import os from 'os';
import path from 'path';
import type { AddressInfo } from 'net';
import { createDatabase } from '../server/db.ts';
import { LedgerError, LedgerService } from '../server/services/ledgerService.ts';
import { createExpressApp } from '../server/app.ts';

function makeTempDbPath(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kavi-test-'));
  return path.join(dir, 'kavi-test.db');
}

describe('Ledger Engine, SQLite Persistence, and REST API', () => {
  const tempPaths: string[] = [];

  afterEach(() => {
    for (const p of tempPaths.splice(0)) {
      const dir = path.dirname(p);
      if (fs.existsSync(dir)) {
        fs.rmSync(dir, { recursive: true, force: true });
      }
    }
  });

  it('initializes schema, seeds realistic demo data, and calculates balances accurately', () => {
    const db = createDatabase({ dbPath: ':memory:', seedDemo: true });
    const service = new LedgerService(db);

    const summary = service.getDashboardSummary();
    assert.equal(summary.total_customers, 5);
    assert.equal(summary.total_outstanding, 1350);
    assert.equal(summary.has_demo_data, true);

    const customers = service.listCustomers();
    const ramesh = customers.find((c) => c.name === 'Ramesh');
    const kumar = customers.find((c) => c.name === 'Kumar');
    const priya = customers.find((c) => c.name === 'Priya');

    assert.equal(ramesh?.outstanding_balance, 300);
    assert.equal(kumar?.outstanding_balance, 500);
    assert.equal(priya?.outstanding_balance, 250);

    db.close();
  });

  it('persists customers and transactions across database restarts', () => {
    const dbPath = makeTempDbPath();
    tempPaths.push(dbPath);

    // Session 1: Create customer and credit entry
    const db1 = createDatabase({ dbPath, seedDemo: false });
    const s1 = new LedgerService(db1);
    const created = s1.createCustomer({ name: 'Karthik', phone: '9840011223' });
    s1.createTransaction({
      customer_id: created.id,
      type: 'CREDIT',
      amount: 750,
      description: 'Groceries',
    });
    s1.createTransaction({
      customer_id: created.id,
      type: 'REPAYMENT',
      amount: 250,
      description: 'Cash',
    });
    db1.close();

    // Session 2: Reopen database from disk and verify persistence
    const db2 = createDatabase({ dbPath, seedDemo: false });
    const s2 = new LedgerService(db2);
    const fetched = s2.getCustomerById(created.id);
    assert.equal(fetched.name, 'Karthik');
    assert.equal(fetched.total_credit, 750);
    assert.equal(fetched.total_repayments, 250);
    assert.equal(fetched.outstanding_balance, 500);
    db2.close();
  });

  it('preserves customer transactions when demo data is cleared or restored', () => {
    const db = createDatabase({ dbPath: ':memory:', seedDemo: true });
    const service = new LedgerService(db);
    const ramesh = service.listCustomers().find((customer) => customer.name === 'Ramesh');
    assert.ok(ramesh);

    service.createTransaction({
      customer_id: ramesh.id,
      type: 'CREDIT',
      amount: 50,
      description: 'Customer purchase',
    });
    const userTransaction = service.createTransaction({
      customer_id: ramesh.id,
      type: 'CREDIT',
      amount: 20,
      description: 'Audited correction',
    });
    service.undoTransaction(userTransaction.transaction.id, 'Retain user audit');

    const cleared = service.clearDemoData();
    assert.equal(cleared.has_demo_data, false);
    assert.equal(cleared.total_customers, 1);
    assert.equal(service.getCustomerById(ramesh.id).outstanding_balance, 50);
    assert.equal(service.getCustomerById(ramesh.id).is_demo, false);
    assert.equal(
      (db.prepare('SELECT COUNT(*) AS count FROM transaction_audit WHERE transaction_id = ?')
        .get(userTransaction.transaction.id) as { count: number }).count,
      1
    );

    const restored = service.resetDemoData();
    const preservedCustomer = service.getCustomerById(ramesh.id);
    assert.equal(restored.total_customers, 5);
    assert.equal(preservedCustomer.outstanding_balance, 50);
    assert.equal(preservedCustomer.transaction_count, 1);
    assert.equal(service.listCustomers().filter((customer) => customer.name === 'Ramesh').length, 1);

    db.close();
  });

  it('enforces overpayment confirmation, duplicate protection, invalid amounts, and auditable undo', () => {
    const db = createDatabase({ dbPath: ':memory:', seedDemo: false });
    const service = new LedgerService(db);
    const cust = service.createCustomer({ name: 'Meena' });

    // Reject invalid amounts
    assert.throws(
      () => service.createTransaction({ customer_id: cust.id, type: 'CREDIT', amount: 0 }),
      (err: unknown) => err instanceof LedgerError && err.code === 'INVALID_AMOUNT'
    );
    assert.throws(
      () => service.createTransaction({ customer_id: cust.id, type: 'CREDIT', amount: -100 }),
      (err: unknown) => err instanceof LedgerError && err.code === 'INVALID_AMOUNT'
    );
    assert.throws(
      () => service.createTransaction({ customer_id: cust.id, type: 'CREDIT', amount: 0.001 }),
      (err: unknown) => err instanceof LedgerError && err.code === 'INVALID_AMOUNT'
    );

    // Duplicate submission prevented via idempotency key
    const first = service.createTransaction({
      customer_id: cust.id,
      type: 'CREDIT',
      amount: 400,
      idempotency_key: 'req-123',
    });
    const duplicate = service.createTransaction({
      customer_id: cust.id,
      type: 'CREDIT',
      amount: 400,
      idempotency_key: 'req-123',
    });
    assert.equal(first.duplicate_prevented, false);
    assert.equal(duplicate.duplicate_prevented, true);
    assert.equal(service.getCustomerById(cust.id).outstanding_balance, 400);

    // Repayment exceeding balance requires confirmation
    assert.throws(
      () => service.createTransaction({ customer_id: cust.id, type: 'REPAYMENT', amount: 500 }),
      (err: unknown) => err instanceof LedgerError && err.code === 'OVERPAYMENT_CONFIRMATION_REQUIRED'
    );

    // Explicitly confirmed overpayment succeeds
    const overpaid = service.createTransaction({
      customer_id: cust.id,
      type: 'REPAYMENT',
      amount: 500,
      allow_overpayment: true,
    });
    assert.equal(overpaid.customer.outstanding_balance, -100);

    // Undo restores balance and blocks double undo
    const undone = service.undoTransaction(overpaid.transaction.id, 'Entered wrong amount');
    assert.equal(undone.transaction.status, 'UNDONE');
    assert.ok(undone.transaction.undo_reference !== null);
    assert.equal(undone.customer.outstanding_balance, 400);

    assert.throws(
      () => service.undoTransaction(overpaid.transaction.id),
      (err: unknown) => err instanceof LedgerError && err.code === 'ALREADY_UNDONE'
    );

    db.close();
  });

  it('includes all transactions through the end of the selected date', () => {
    const db = createDatabase({ dbPath: ':memory:', seedDemo: false });
    const service = new LedgerService(db);
    const customer = service.createCustomer({ name: 'Date Filter Check' });
    service.createTransaction({ customer_id: customer.id, type: 'CREDIT', amount: 100 });

    const today = new Date().toISOString().slice(0, 10);
    assert.equal(service.listTransactions({ dateTo: today }).length, 1);

    db.close();
  });

  it('serves complete REST API endpoints with proper validation and HTTP status codes', async () => {
    const db = createDatabase({ dbPath: ':memory:', seedDemo: true });
    const app = createExpressApp(db);

    const server = await new Promise<ReturnType<typeof app.listen>>((resolve) => {
      const s = app.listen(0, '127.0.0.1', () => resolve(s));
    });

    try {
      const { port } = server.address() as AddressInfo;
      const base = `http://127.0.0.1:${port}/api`;

      // Health
      const healthRes = await fetch(`${base}/health`);
      assert.equal(healthRes.status, 200);
      const healthJson = await healthRes.json();
      assert.equal(healthJson.ok, true);

      // Dashboard
      const dashRes = await fetch(`${base}/dashboard`);
      assert.equal(dashRes.status, 200);
      const dashJson = await dashRes.json();
      assert.equal(dashJson.data.total_customers, 5);
      assert.equal(dashJson.data.total_outstanding, 1350);

      // Create customer
      const createCustRes = await fetch(`${base}/customers`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: 'Arun', phone: '9876543210' }),
      });
      assert.equal(createCustRes.status, 201);
      const createCustJson = await createCustRes.json();
      const arunId = createCustJson.data.id;

      // Search customer
      const searchRes = await fetch(`${base}/customers?search=Arun`);
      const searchJson = await searchRes.json();
      assert.equal(searchJson.data.length, 1);
      assert.equal(searchJson.data[0].name, 'Arun');

      // Record credit and repayment
      const tx1Res = await fetch(`${base}/transactions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customer_id: arunId,
          type: 'CREDIT',
          amount: 600,
          description: 'Groceries',
          idempotency_key: 'api-test-1',
        }),
      });
      assert.equal(tx1Res.status, 201);

      const tx2Res = await fetch(`${base}/transactions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customer_id: arunId,
          type: 'REPAYMENT',
          amount: 250,
          idempotency_key: 'api-test-2',
        }),
      });
      assert.equal(tx2Res.status, 201);
      const tx2Json = await tx2Res.json();
      assert.equal(tx2Json.data.customer.outstanding_balance, 350);

      // Undo repayment via API
      const undoRes = await fetch(`${base}/transactions/${tx2Json.data.transaction.id}/undo`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ note: 'Test undo' }),
      });
      assert.equal(undoRes.status, 200);
      const undoJson = await undoRes.json();
      assert.equal(undoJson.data.customer.outstanding_balance, 600);

      // Unknown customer returns 404
      const missingRes = await fetch(`${base}/customers/99999`);
      assert.equal(missingRes.status, 404);

      // Update settings
      const settingsRes = await fetch(`${base}/settings`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ shop_name: 'Kavi Mart', preferred_language: 'ta', speech_language: 'ta-IN' }),
      });
      assert.equal(settingsRes.status, 200);
      const settingsJson = await settingsRes.json();
      assert.equal(settingsJson.data.shop_name, 'Kavi Mart');
      assert.equal(settingsJson.data.preferred_language, 'ta');

      // Clear demo data and reset demo data
      const clearRes = await fetch(`${base}/demo/clear`, { method: 'POST' });
      assert.equal(clearRes.status, 200);
      const clearJson = await clearRes.json();
      assert.equal(clearJson.data.has_demo_data, false);
      assert.equal(clearJson.data.total_customers, 1); // Arun remains

      const resetRes = await fetch(`${base}/demo/reset`, { method: 'POST' });
      assert.equal(resetRes.status, 200);
      const resetJson = await resetRes.json();
      assert.equal(resetJson.data.total_customers, 6);
      assert.equal(resetJson.data.total_outstanding, 1950);
      const preservedCustomerRes = await fetch(`${base}/customers/${arunId}`);
      const preservedCustomerJson = await preservedCustomerRes.json();
      assert.equal(preservedCustomerJson.data.outstanding_balance, 600);
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
      db.close();
    }
  });
});
