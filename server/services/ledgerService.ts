import type Database from 'better-sqlite3';
import { clearDemoDataset, seedDemoDataset } from '../db.ts';

export type TransactionType = 'CREDIT' | 'REPAYMENT';
export type TransactionStatus = 'CONFIRMED' | 'UNDONE';

export interface CustomerRecord {
  id: number;
  name: string;
  phone: string | null;
  is_demo: boolean;
  created_at: string;
  updated_at: string;
  total_credit: number;
  total_repayments: number;
  outstanding_balance: number;
  transaction_count: number;
}

export interface TransactionRecord {
  id: number;
  customer_id: number;
  customer_name: string;
  type: TransactionType;
  amount: number;
  description: string | null;
  created_at: string;
  status: TransactionStatus;
  undo_reference: number | null;
  idempotency_key: string | null;
  is_demo: boolean;
}

export interface SettingsRecord {
  id: number;
  shop_name: string;
  preferred_language: 'en' | 'ta';
  speech_language: 'en-IN' | 'ta-IN';
  demo_initialized: boolean;
  updated_at: string;
}

export interface DashboardSummary {
  total_outstanding: number;
  total_customers: number;
  today_credit: number;
  today_repayments: number;
  recent_transactions: TransactionRecord[];
  has_demo_data: boolean;
  settings: SettingsRecord;
}

export class LedgerError extends Error {
  statusCode: number;
  code: string;
  details?: Record<string, unknown>;

  constructor(statusCode: number, code: string, message: string, details?: Record<string, unknown>) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }
}

function roundCurrency(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function mapCustomerRow(row: Record<string, unknown>): CustomerRecord {
  const totalCredit = roundCurrency(Number(row.total_credit ?? 0));
  const totalRepayments = roundCurrency(Number(row.total_repayments ?? 0));
  return {
    id: Number(row.id),
    name: String(row.name),
    phone: row.phone ? String(row.phone) : null,
    is_demo: Boolean(row.is_demo),
    created_at: String(row.created_at),
    updated_at: String(row.updated_at),
    total_credit: totalCredit,
    total_repayments: totalRepayments,
    outstanding_balance: roundCurrency(totalCredit - totalRepayments),
    transaction_count: Number(row.transaction_count ?? 0),
  };
}

function mapTransactionRow(row: Record<string, unknown>): TransactionRecord {
  return {
    id: Number(row.id),
    customer_id: Number(row.customer_id),
    customer_name: String(row.customer_name ?? ''),
    type: row.type as TransactionType,
    amount: roundCurrency(Number(row.amount)),
    description: row.description ? String(row.description) : null,
    created_at: String(row.created_at),
    status: row.status as TransactionStatus,
    undo_reference: row.undo_reference !== null && row.undo_reference !== undefined ? Number(row.undo_reference) : null,
    idempotency_key: row.idempotency_key ? String(row.idempotency_key) : null,
    is_demo: Boolean(row.is_demo),
  };
}

export class LedgerService {
  db: Database.Database;

  constructor(db: Database.Database) {
    this.db = db;
  }

  getSettings(): SettingsRecord {
    const row = this.db.prepare('SELECT * FROM settings WHERE id = 1').get() as Record<string, unknown> | undefined;
    if (!row) {
      const now = new Date().toISOString();
      this.db
        .prepare(
          `INSERT INTO settings (id, shop_name, preferred_language, speech_language, demo_initialized, updated_at)
           VALUES (1, 'Sri Murugan Provision Store', 'en', 'en-IN', 0, ?)`
        )
        .run(now);
      return {
        id: 1,
        shop_name: 'Sri Murugan Provision Store',
        preferred_language: 'en',
        speech_language: 'en-IN',
        demo_initialized: false,
        updated_at: now,
      };
    }

    return {
      id: 1,
      shop_name: String(row.shop_name),
      preferred_language: (row.preferred_language === 'ta' ? 'ta' : 'en'),
      speech_language: (row.speech_language === 'ta-IN' ? 'ta-IN' : 'en-IN'),
      demo_initialized: Boolean(row.demo_initialized),
      updated_at: String(row.updated_at),
    };
  }

  updateSettings(input: {
    shop_name?: string;
    preferred_language?: string;
    speech_language?: string;
  }): SettingsRecord {
    const current = this.getSettings();
    const shopName =
      typeof input.shop_name === 'string' ? input.shop_name.trim() : current.shop_name;

    if (!shopName || shopName.length > 100) {
      throw new LedgerError(400, 'INVALID_SHOP_NAME', 'Shop name must be between 1 and 100 characters.');
    }

    const preferredLanguage =
      input.preferred_language !== undefined ? input.preferred_language : current.preferred_language;
    if (preferredLanguage !== 'en' && preferredLanguage !== 'ta') {
      throw new LedgerError(400, 'INVALID_LANGUAGE', 'Preferred language must be "en" or "ta".');
    }

    const speechLanguage =
      input.speech_language !== undefined ? input.speech_language : current.speech_language;
    if (speechLanguage !== 'en-IN' && speechLanguage !== 'ta-IN') {
      throw new LedgerError(400, 'INVALID_SPEECH_LANGUAGE', 'Speech language must be "en-IN" or "ta-IN".');
    }

    const now = new Date().toISOString();
    this.db
      .prepare(
        `UPDATE settings
         SET shop_name = ?, preferred_language = ?, speech_language = ?, updated_at = ?
         WHERE id = 1`
      )
      .run(shopName, preferredLanguage, speechLanguage, now);

    return this.getSettings();
  }

  listCustomers(search?: string): CustomerRecord[] {
    const query = typeof search === 'string' ? search.trim() : '';
    const baseSql = `
      SELECT
        c.id,
        c.name,
        c.phone,
        c.is_demo,
        c.created_at,
        c.updated_at,
        COALESCE(SUM(CASE WHEN t.type = 'CREDIT' AND t.status = 'CONFIRMED' THEN t.amount ELSE 0 END), 0) AS total_credit,
        COALESCE(SUM(CASE WHEN t.type = 'REPAYMENT' AND t.status = 'CONFIRMED' THEN t.amount ELSE 0 END), 0) AS total_repayments,
        COUNT(CASE WHEN t.status = 'CONFIRMED' THEN 1 END) AS transaction_count
      FROM customers c
      LEFT JOIN transactions t ON t.customer_id = c.id
    `;

    let rows: Record<string, unknown>[];
    if (query) {
      const pattern = `%${query}%`;
      rows = this.db
        .prepare(
          `${baseSql}
           WHERE c.name LIKE ? OR COALESCE(c.phone, '') LIKE ?
           GROUP BY c.id
           ORDER BY (COALESCE(SUM(CASE WHEN t.type = 'CREDIT' AND t.status = 'CONFIRMED' THEN t.amount ELSE 0 END), 0) -
                     COALESCE(SUM(CASE WHEN t.type = 'REPAYMENT' AND t.status = 'CONFIRMED' THEN t.amount ELSE 0 END), 0)) DESC,
                    c.name ASC`
        )
        .all(pattern, pattern) as Record<string, unknown>[];
    } else {
      rows = this.db
        .prepare(
          `${baseSql}
           GROUP BY c.id
           ORDER BY c.updated_at DESC, c.name ASC`
        )
        .all() as Record<string, unknown>[];
    }

    return rows.map(mapCustomerRow);
  }

  getCustomerById(id: number): CustomerRecord {
    if (!Number.isInteger(id) || id <= 0) {
      throw new LedgerError(400, 'INVALID_CUSTOMER_ID', 'Customer ID must be a positive integer.');
    }

    const row = this.db
      .prepare(
        `SELECT
           c.id,
           c.name,
           c.phone,
           c.is_demo,
           c.created_at,
           c.updated_at,
           COALESCE(SUM(CASE WHEN t.type = 'CREDIT' AND t.status = 'CONFIRMED' THEN t.amount ELSE 0 END), 0) AS total_credit,
           COALESCE(SUM(CASE WHEN t.type = 'REPAYMENT' AND t.status = 'CONFIRMED' THEN t.amount ELSE 0 END), 0) AS total_repayments,
           COUNT(CASE WHEN t.status = 'CONFIRMED' THEN 1 END) AS transaction_count
         FROM customers c
         LEFT JOIN transactions t ON t.customer_id = c.id
         WHERE c.id = ?
         GROUP BY c.id`
      )
      .get(id) as Record<string, unknown> | undefined;

    if (!row) {
      throw new LedgerError(404, 'CUSTOMER_NOT_FOUND', 'Customer not found.');
    }

    return mapCustomerRow(row);
  }

  createCustomer(input: { name: string; phone?: string | null }): CustomerRecord {
    const name = typeof input.name === 'string' ? input.name.trim().replace(/\s+/g, ' ') : '';
    if (!name || name.length < 1 || name.length > 80) {
      throw new LedgerError(400, 'INVALID_CUSTOMER_NAME', 'Customer name must be between 1 and 80 characters.');
    }

    const phone =
      typeof input.phone === 'string' && input.phone.trim().length > 0
        ? input.phone.trim().slice(0, 24)
        : null;

    if (phone && !/^[0-9+\-\s()]{6,24}$/.test(phone)) {
      throw new LedgerError(400, 'INVALID_PHONE', 'Phone number format is invalid.');
    }

    const existing = this.db
      .prepare('SELECT id FROM customers WHERE LOWER(name) = LOWER(?)')
      .get(name) as { id: number } | undefined;

    if (existing) {
      throw new LedgerError(409, 'DUPLICATE_CUSTOMER', `A customer named "${name}" already exists.`, {
        existingCustomerId: existing.id,
      });
    }

    const now = new Date().toISOString();
    const result = this.db
      .prepare(
        `INSERT INTO customers (name, phone, is_demo, created_at, updated_at)
         VALUES (?, ?, 0, ?, ?)`
      )
      .run(name, phone, now, now);

    return this.getCustomerById(Number(result.lastInsertRowid));
  }

  updateCustomer(id: number, input: { name?: string; phone?: string | null }): CustomerRecord {
    const existing = this.getCustomerById(id);

    const name =
      typeof input.name === 'string' ? input.name.trim().replace(/\s+/g, ' ') : existing.name;
    if (!name || name.length > 80) {
      throw new LedgerError(400, 'INVALID_CUSTOMER_NAME', 'Customer name must be between 1 and 80 characters.');
    }

    const phone =
      input.phone === null
        ? null
        : typeof input.phone === 'string'
        ? input.phone.trim().length > 0
          ? input.phone.trim().slice(0, 24)
          : null
        : existing.phone;

    if (phone && !/^[0-9+\-\s()]{6,24}$/.test(phone)) {
      throw new LedgerError(400, 'INVALID_PHONE', 'Phone number format is invalid.');
    }

    const duplicate = this.db
      .prepare('SELECT id FROM customers WHERE LOWER(name) = LOWER(?) AND id != ?')
      .get(name, id) as { id: number } | undefined;

    if (duplicate) {
      throw new LedgerError(409, 'DUPLICATE_CUSTOMER', `Another customer named "${name}" already exists.`);
    }

    const now = new Date().toISOString();
    this.db
      .prepare('UPDATE customers SET name = ?, phone = ?, updated_at = ? WHERE id = ?')
      .run(name, phone, now, id);

    return this.getCustomerById(id);
  }

  deleteCustomer(id: number): { deleted: boolean; id: number } {
    this.getCustomerById(id);
    this.db.prepare('DELETE FROM customers WHERE id = ?').run(id);
    return { deleted: true, id };
  }

  listTransactions(filters: {
    customerId?: number;
    type?: TransactionType;
    status?: TransactionStatus;
    search?: string;
    dateFrom?: string;
    dateTo?: string;
    limit?: number;
  } = {}): TransactionRecord[] {
    const conditions: string[] = [];
    const params: unknown[] = [];

    if (filters.customerId !== undefined) {
      if (!Number.isInteger(filters.customerId) || filters.customerId <= 0) {
        throw new LedgerError(400, 'INVALID_CUSTOMER_ID', 'Customer ID filter must be a positive integer.');
      }
      conditions.push('t.customer_id = ?');
      params.push(filters.customerId);
    }

    if (filters.type !== undefined) {
      if (filters.type !== 'CREDIT' && filters.type !== 'REPAYMENT') {
        throw new LedgerError(400, 'INVALID_TYPE', 'Transaction type must be CREDIT or REPAYMENT.');
      }
      conditions.push('t.type = ?');
      params.push(filters.type);
    }

    if (filters.status !== undefined) {
      if (filters.status !== 'CONFIRMED' && filters.status !== 'UNDONE') {
        throw new LedgerError(400, 'INVALID_STATUS', 'Transaction status must be CONFIRMED or UNDONE.');
      }
      conditions.push('t.status = ?');
      params.push(filters.status);
    }

    if (filters.search && filters.search.trim().length > 0) {
      const pattern = `%${filters.search.trim()}%`;
      conditions.push('(c.name LIKE ? OR COALESCE(t.description, \'\') LIKE ?)');
      params.push(pattern, pattern);
    }

    if (filters.dateFrom) {
      conditions.push('t.created_at >= ?');
      params.push(filters.dateFrom);
    }

    if (filters.dateTo) {
      conditions.push("t.created_at < date(?, '+1 day')");
      params.push(filters.dateTo);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const limit = filters.limit && filters.limit > 0 ? Math.min(filters.limit, 500) : 200;

    const rows = this.db
      .prepare(
        `SELECT t.*, c.name AS customer_name
         FROM transactions t
         INNER JOIN customers c ON c.id = t.customer_id
         ${whereClause}
         ORDER BY t.created_at DESC, t.id DESC
         LIMIT ?`
      )
      .all(...params, limit) as Record<string, unknown>[];

    return rows.map(mapTransactionRow);
  }

  getTransactionById(id: number): TransactionRecord {
    if (!Number.isInteger(id) || id <= 0) {
      throw new LedgerError(400, 'INVALID_TRANSACTION_ID', 'Transaction ID must be a positive integer.');
    }

    const row = this.db
      .prepare(
        `SELECT t.*, c.name AS customer_name
         FROM transactions t
         INNER JOIN customers c ON c.id = t.customer_id
         WHERE t.id = ?`
      )
      .get(id) as Record<string, unknown> | undefined;

    if (!row) {
      throw new LedgerError(404, 'TRANSACTION_NOT_FOUND', 'Transaction not found.');
    }

    return mapTransactionRow(row);
  }

  createTransaction(input: {
    customer_id: number;
    type: TransactionType;
    amount: number;
    description?: string | null;
    allow_overpayment?: boolean;
    idempotency_key?: string | null;
  }): { transaction: TransactionRecord; customer: CustomerRecord; duplicate_prevented: boolean } {
    const customerId = Number(input.customer_id);
    if (!Number.isInteger(customerId) || customerId <= 0) {
      throw new LedgerError(400, 'INVALID_CUSTOMER_ID', 'A valid customer is required.');
    }

    if (input.type !== 'CREDIT' && input.type !== 'REPAYMENT') {
      throw new LedgerError(400, 'INVALID_TYPE', 'Transaction type must be CREDIT or REPAYMENT.');
    }

    const rawAmount = Number(input.amount);
    if (!Number.isFinite(rawAmount) || rawAmount <= 0 || rawAmount > 10000000) {
      throw new LedgerError(400, 'INVALID_AMOUNT', 'Amount must be greater than zero and realistic.');
    }
    const amount = roundCurrency(rawAmount);
    if (amount <= 0) {
      throw new LedgerError(400, 'INVALID_AMOUNT', 'Amount must be at least ₹0.01.');
    }

    const description =
      typeof input.description === 'string' && input.description.trim().length > 0
        ? input.description.trim().slice(0, 200)
        : null;

    const idempotencyKey =
      typeof input.idempotency_key === 'string' && input.idempotency_key.trim().length > 0
        ? input.idempotency_key.trim().slice(0, 128)
        : null;

    const executeTx = this.db.transaction(() => {
      if (idempotencyKey) {
        const existingTx = this.db
          .prepare('SELECT id FROM transactions WHERE idempotency_key = ?')
          .get(idempotencyKey) as { id: number } | undefined;

        if (existingTx) {
          const tx = this.getTransactionById(existingTx.id);
          const customer = this.getCustomerById(tx.customer_id);
          return { transaction: tx, customer, duplicate_prevented: true };
        }
      }

      const customer = this.getCustomerById(customerId);

      if (input.type === 'REPAYMENT' && amount > customer.outstanding_balance && !input.allow_overpayment) {
        const excessAmount = roundCurrency(amount - customer.outstanding_balance);
        throw new LedgerError(
          409,
          'OVERPAYMENT_CONFIRMATION_REQUIRED',
          `Repayment of ₹${amount} exceeds ${customer.name}'s outstanding balance of ₹${customer.outstanding_balance} by ₹${excessAmount}.`,
          {
            current_balance: customer.outstanding_balance,
            repayment_amount: amount,
            excess_amount: excessAmount,
            customer_name: customer.name,
          }
        );
      }

      const now = new Date().toISOString();
      const result = this.db
        .prepare(
          `INSERT INTO transactions (customer_id, type, amount, description, created_at, status, undo_reference, idempotency_key, is_demo)
           VALUES (?, ?, ?, ?, ?, 'CONFIRMED', NULL, ?, 0)`
        )
        .run(customerId, input.type, amount, description, now, idempotencyKey);

      this.db.prepare('UPDATE customers SET updated_at = ? WHERE id = ?').run(now, customerId);

      const newId = Number(result.lastInsertRowid);
      return {
        transaction: this.getTransactionById(newId),
        customer: this.getCustomerById(customerId),
        duplicate_prevented: false,
      };
    });

    return executeTx();
  }

  undoTransaction(id: number, note?: string): { transaction: TransactionRecord; customer: CustomerRecord } {
    if (!Number.isInteger(id) || id <= 0) {
      throw new LedgerError(400, 'INVALID_TRANSACTION_ID', 'Transaction ID must be a positive integer.');
    }

    const executeUndo = this.db.transaction(() => {
      const tx = this.getTransactionById(id);

      if (tx.status === 'UNDONE') {
        throw new LedgerError(409, 'ALREADY_UNDONE', 'This transaction has already been undone.');
      }

      const now = new Date().toISOString();
      const auditNote =
        typeof note === 'string' && note.trim().length > 0
          ? note.trim().slice(0, 200)
          : 'Undone by shopkeeper';

      const auditResult = this.db
        .prepare(
          `INSERT INTO transaction_audit (transaction_id, action, note, created_at)
           VALUES (?, 'UNDONE', ?, ?)`
        )
        .run(tx.id, auditNote, now);

      const auditId = Number(auditResult.lastInsertRowid);

      this.db
        .prepare(`UPDATE transactions SET status = 'UNDONE', undo_reference = ? WHERE id = ?`)
        .run(auditId, tx.id);

      this.db.prepare('UPDATE customers SET updated_at = ? WHERE id = ?').run(now, tx.customer_id);

      return {
        transaction: this.getTransactionById(tx.id),
        customer: this.getCustomerById(tx.customer_id),
      };
    });

    return executeUndo();
  }

  getLastConfirmedTransaction(): TransactionRecord | null {
    const row = this.db
      .prepare(
        `SELECT t.*, c.name AS customer_name
         FROM transactions t
         INNER JOIN customers c ON c.id = t.customer_id
         WHERE t.status = 'CONFIRMED'
         ORDER BY t.created_at DESC, t.id DESC
         LIMIT 1`
      )
      .get() as Record<string, unknown> | undefined;

    return row ? mapTransactionRow(row) : null;
  }

  getDashboardSummary(): DashboardSummary {
    const settings = this.getSettings();

    const totals = this.db
      .prepare(
        `SELECT
           COALESCE(SUM(CASE WHEN type = 'CREDIT' AND status = 'CONFIRMED' THEN amount ELSE 0 END), 0) AS total_credit,
           COALESCE(SUM(CASE WHEN type = 'REPAYMENT' AND status = 'CONFIRMED' THEN amount ELSE 0 END), 0) AS total_repayments
         FROM transactions`
      )
      .get() as { total_credit: number; total_repayments: number };

    const customerCountRow = this.db.prepare('SELECT COUNT(*) as count FROM customers').get() as { count: number };

    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);
    const todayIso = startOfToday.toISOString();

    const todayTotals = this.db
      .prepare(
        `SELECT
           COALESCE(SUM(CASE WHEN type = 'CREDIT' AND status = 'CONFIRMED' THEN amount ELSE 0 END), 0) AS today_credit,
           COALESCE(SUM(CASE WHEN type = 'REPAYMENT' AND status = 'CONFIRMED' THEN amount ELSE 0 END), 0) AS today_repayments
         FROM transactions
         WHERE created_at >= ?`
      )
      .get(todayIso) as { today_credit: number; today_repayments: number };

    const demoCountRow = this.db
      .prepare(
        `SELECT
           (SELECT COUNT(*) FROM customers WHERE is_demo = 1) +
           (SELECT COUNT(*) FROM transactions WHERE is_demo = 1) AS count`
      )
      .get() as { count: number };

    const recentTransactions = this.listTransactions({ limit: 8 });

    return {
      total_outstanding: roundCurrency(Number(totals.total_credit) - Number(totals.total_repayments)),
      total_customers: Number(customerCountRow.count),
      today_credit: roundCurrency(Number(todayTotals.today_credit)),
      today_repayments: roundCurrency(Number(todayTotals.today_repayments)),
      recent_transactions: recentTransactions,
      has_demo_data: Number(demoCountRow.count) > 0,
      settings,
    };
  }

  resetDemoData(): DashboardSummary {
    seedDemoDataset(this.db);
    return this.getDashboardSummary();
  }

  clearDemoData(): DashboardSummary {
    const clearTx = this.db.transaction(() => {
      const now = new Date().toISOString();
      clearDemoDataset(this.db);
      this.db.prepare('UPDATE settings SET demo_initialized = 0, updated_at = ? WHERE id = 1').run(now);
    });
    clearTx();
    return this.getDashboardSummary();
  }

  resetAllData(): DashboardSummary {
    const wipeTx = this.db.transaction(() => {
      const now = new Date().toISOString();
      this.db.prepare('DELETE FROM transaction_audit').run();
      this.db.prepare('DELETE FROM transactions').run();
      this.db.prepare('DELETE FROM customers').run();
      this.db.prepare('UPDATE settings SET demo_initialized = 0, updated_at = ? WHERE id = 1').run(now);
    });
    wipeTx();
    return this.getDashboardSummary();
  }
}
