import Database from 'better-sqlite3';
import fs from 'fs';
import path from 'path';

export interface DatabaseOptions {
  dbPath?: string;
  seedDemo?: boolean;
}

export function resolveDbPath(customPath?: string): string {
  if (customPath === ':memory:') {
    return ':memory:';
  }
  const rawPath = customPath || process.env.DATABASE_PATH || path.join(process.cwd(), 'data', 'kavi.db');
  return path.resolve(rawPath);
}

export function createDatabase(options: DatabaseOptions = {}): Database.Database {
  const dbPath = resolveDbPath(options.dbPath);

  if (dbPath !== ':memory:') {
    const dir = path.dirname(dbPath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  }

  const db = new Database(dbPath);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');
  db.pragma('busy_timeout = 5000');

  initializeSchema(db);

  if (options.seedDemo !== false) {
    seedInitialDataIfNeeded(db);
  }

  return db;
}

export function initializeSchema(db: Database.Database): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS customers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL COLLATE NOCASE,
      phone TEXT,
      is_demo INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS transactions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      customer_id INTEGER NOT NULL,
      type TEXT NOT NULL CHECK(type IN ('CREDIT', 'REPAYMENT')),
      amount REAL NOT NULL CHECK(amount > 0),
      description TEXT,
      created_at TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'CONFIRMED' CHECK(status IN ('CONFIRMED', 'UNDONE')),
      undo_reference INTEGER,
      idempotency_key TEXT UNIQUE,
      is_demo INTEGER NOT NULL DEFAULT 0,
      FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS transaction_audit (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      transaction_id INTEGER NOT NULL,
      action TEXT NOT NULL,
      note TEXT,
      created_at TEXT NOT NULL,
      FOREIGN KEY (transaction_id) REFERENCES transactions(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS settings (
      id INTEGER PRIMARY KEY CHECK(id = 1),
      shop_name TEXT NOT NULL,
      preferred_language TEXT NOT NULL DEFAULT 'en' CHECK(preferred_language IN ('en', 'ta')),
      speech_language TEXT NOT NULL DEFAULT 'en-IN' CHECK(speech_language IN ('en-IN', 'ta-IN')),
      demo_initialized INTEGER NOT NULL DEFAULT 1,
      updated_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_customers_name ON customers(name);
    CREATE INDEX IF NOT EXISTS idx_transactions_customer_id ON transactions(customer_id);
    CREATE INDEX IF NOT EXISTS idx_transactions_created_at ON transactions(created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_transactions_status_type ON transactions(status, type);
  `);
}

function isoHoursAgo(hoursAgo: number): string {
  const date = new Date(Date.now() - hoursAgo * 60 * 60 * 1000);
  return date.toISOString();
}

export function seedInitialDataIfNeeded(db: Database.Database): void {
  const now = new Date().toISOString();

  const existingSettings = db.prepare('SELECT id, demo_initialized FROM settings WHERE id = 1').get() as
    | { id: number; demo_initialized: number }
    | undefined;

  if (!existingSettings) {
    db.prepare(
      `INSERT INTO settings (id, shop_name, preferred_language, speech_language, demo_initialized, updated_at)
       VALUES (1, ?, 'en', 'en-IN', 1, ?)`
    ).run('Sri Murugan Provision Store', now);
  }

  const customerCountRow = db.prepare('SELECT COUNT(*) as count FROM customers').get() as { count: number };
  const settingsRow = db.prepare('SELECT demo_initialized FROM settings WHERE id = 1').get() as {
    demo_initialized: number;
  };

  if (customerCountRow.count === 0 && settingsRow.demo_initialized === 1) {
    seedDemoDataset(db);
  }
}

export function clearDemoDataset(db: Database.Database): void {
  db.prepare(
    `DELETE FROM transaction_audit
     WHERE transaction_id IN (SELECT id FROM transactions WHERE is_demo = 1)`
  ).run();
  db.prepare('DELETE FROM transactions WHERE is_demo = 1').run();
  db.prepare(
    `UPDATE customers
     SET is_demo = 0
     WHERE is_demo = 1
       AND EXISTS (SELECT 1 FROM transactions WHERE customer_id = customers.id)`
  ).run();
  db.prepare('DELETE FROM customers WHERE is_demo = 1').run();
}

export function seedDemoDataset(db: Database.Database): void {
  const insertDemo = db.transaction(() => {
    const now = new Date().toISOString();
    clearDemoDataset(db);

    const insertCustomer = db.prepare(
      `INSERT INTO customers (name, phone, is_demo, created_at, updated_at)
       VALUES (?, ?, 1, ?, ?)`
    );
    const createDemoCustomer = (name: string, phone: string, hoursAgo: number): number | null => {
      const existing = db
        .prepare('SELECT id FROM customers WHERE name = ? COLLATE NOCASE')
        .get(name) as { id: number } | undefined;
      if (existing) {
        return null;
      }
      return Number(insertCustomer.run(name, phone, isoHoursAgo(hoursAgo), now).lastInsertRowid);
    };

    const rameshId = createDemoCustomer('Ramesh', '98401 22310', 72);
    const kumarId = createDemoCustomer('Kumar', '94432 88104', 96);
    const priyaId = createDemoCustomer('Priya', '97890 45123', 48);
    const lakshmiId = createDemoCustomer('Lakshmi', '98421 67019', 120);
    const sureshId = createDemoCustomer('Suresh', '99405 33912', 144);

    const insertTx = db.prepare(
      `INSERT INTO transactions (customer_id, type, amount, description, created_at, status, undo_reference, idempotency_key, is_demo)
       VALUES (?, ?, ?, ?, ?, 'CONFIRMED', NULL, NULL, 1)`
    );
    const addDemoTransaction = (
      customerId: number | null,
      type: 'CREDIT' | 'REPAYMENT',
      amount: number,
      description: string,
      hoursAgo: number
    ): void => {
      if (customerId !== null) {
        insertTx.run(customerId, type, amount, description, isoHoursAgo(hoursAgo));
      }
    };

    addDemoTransaction(rameshId, 'CREDIT', 500, 'Rice & groceries (Sample)', 3.5);
    addDemoTransaction(rameshId, 'REPAYMENT', 200, 'Cash paid at counter (Sample)', 1.2);
    addDemoTransaction(kumarId, 'CREDIT', 800, 'Cooking oil & pulses (Sample)', 26);
    addDemoTransaction(kumarId, 'REPAYMENT', 300, 'UPI repayment (Sample)', 2.1);
    addDemoTransaction(priyaId, 'CREDIT', 250, 'Milk, bread & biscuits (Sample)', 4.2);
    addDemoTransaction(lakshmiId, 'CREDIT', 420, 'Monthly provisions (Sample)', 50);
    addDemoTransaction(lakshmiId, 'REPAYMENT', 120, 'Partial cash payment (Sample)', 24);
    addDemoTransaction(sureshId, 'CREDIT', 650, 'Sugar, tea & flour (Sample)', 74);
    addDemoTransaction(sureshId, 'REPAYMENT', 650, 'Full bill settled (Sample)', 0.6);

    db.prepare(`UPDATE settings SET demo_initialized = 1, updated_at = ? WHERE id = 1`).run(now);
  });

  insertDemo();
}
