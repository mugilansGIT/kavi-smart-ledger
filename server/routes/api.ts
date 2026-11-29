import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import { LedgerError, LedgerService } from '../services/ledgerService.ts';
import type { TransactionStatus, TransactionType } from '../services/ledgerService.ts';

function parsePositiveInt(raw: string | undefined): number | null {
  if (!raw || !/^\d+$/.test(raw)) {
    return null;
  }
  const parsed = Number(raw);
  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : null;
}

export function createApiRouter(service: LedgerService): express.Router {
  const router = express.Router();

  router.get('/health', (_req: Request, res: Response) => {
    try {
      const settings = service.getSettings();
      res.status(200).json({
        ok: true,
        status: 'healthy',
        service: 'kavi-ledger',
        timestamp: new Date().toISOString(),
        shop_name: settings.shop_name,
      });
    } catch {
      res.status(503).json({
        ok: false,
        status: 'unhealthy',
        error: { code: 'DB_UNAVAILABLE', message: 'Database health check failed.' },
      });
    }
  });

  router.get('/dashboard', (_req: Request, res: Response, next: NextFunction) => {
    try {
      const summary = service.getDashboardSummary();
      res.json({ ok: true, data: summary });
    } catch (err) {
      next(err);
    }
  });

  router.get('/customers', (req: Request, res: Response, next: NextFunction) => {
    try {
      const search = typeof req.query.search === 'string' ? req.query.search : undefined;
      const customers = service.listCustomers(search);
      res.json({ ok: true, data: customers });
    } catch (err) {
      next(err);
    }
  });

  router.post('/customers', (req: Request, res: Response, next: NextFunction) => {
    try {
      const body = req.body && typeof req.body === 'object' ? req.body : {};
      const customer = service.createCustomer({
        name: body.name,
        phone: body.phone,
      });
      res.status(201).json({ ok: true, data: customer });
    } catch (err) {
      next(err);
    }
  });

  router.get('/customers/:id', (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = parsePositiveInt(req.params.id);
      if (!id) {
        throw new LedgerError(400, 'INVALID_CUSTOMER_ID', 'Customer ID must be a positive integer.');
      }
      const customer = service.getCustomerById(id);
      res.json({ ok: true, data: customer });
    } catch (err) {
      next(err);
    }
  });

  router.put('/customers/:id', (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = parsePositiveInt(req.params.id);
      if (!id) {
        throw new LedgerError(400, 'INVALID_CUSTOMER_ID', 'Customer ID must be a positive integer.');
      }
      const body = req.body && typeof req.body === 'object' ? req.body : {};
      const customer = service.updateCustomer(id, {
        name: body.name,
        phone: body.phone,
      });
      res.json({ ok: true, data: customer });
    } catch (err) {
      next(err);
    }
  });

  router.delete('/customers/:id', (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = parsePositiveInt(req.params.id);
      if (!id) {
        throw new LedgerError(400, 'INVALID_CUSTOMER_ID', 'Customer ID must be a positive integer.');
      }
      const result = service.deleteCustomer(id);
      res.json({ ok: true, data: result });
    } catch (err) {
      next(err);
    }
  });

  router.get('/customers/:id/transactions', (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = parsePositiveInt(req.params.id);
      if (!id) {
        throw new LedgerError(400, 'INVALID_CUSTOMER_ID', 'Customer ID must be a positive integer.');
      }
      service.getCustomerById(id);
      const transactions = service.listTransactions({ customerId: id });
      res.json({ ok: true, data: transactions });
    } catch (err) {
      next(err);
    }
  });

  router.get('/transactions', (req: Request, res: Response, next: NextFunction) => {
    try {
      const customerId =
        typeof req.query.customerId === 'string' && req.query.customerId.length > 0
          ? parsePositiveInt(req.query.customerId) ?? -1
          : undefined;

      const type =
        typeof req.query.type === 'string' && req.query.type.length > 0
          ? (req.query.type as TransactionType)
          : undefined;

      const status =
        typeof req.query.status === 'string' && req.query.status.length > 0
          ? (req.query.status as TransactionStatus)
          : undefined;

      const search = typeof req.query.search === 'string' ? req.query.search : undefined;
      const dateFrom = typeof req.query.dateFrom === 'string' && req.query.dateFrom ? req.query.dateFrom : undefined;
      const dateTo = typeof req.query.dateTo === 'string' && req.query.dateTo ? req.query.dateTo : undefined;
      const limit =
        typeof req.query.limit === 'string' && /^\d+$/.test(req.query.limit)
          ? Number(req.query.limit)
          : undefined;

      const transactions = service.listTransactions({
        customerId,
        type,
        status,
        search,
        dateFrom,
        dateTo,
        limit,
      });

      res.json({ ok: true, data: transactions });
    } catch (err) {
      next(err);
    }
  });

  router.get('/transactions/last', (_req: Request, res: Response, next: NextFunction) => {
    try {
      const last = service.getLastConfirmedTransaction();
      res.json({ ok: true, data: last });
    } catch (err) {
      next(err);
    }
  });

  router.post('/transactions', (req: Request, res: Response, next: NextFunction) => {
    try {
      const body = req.body && typeof req.body === 'object' ? req.body : {};
      const result = service.createTransaction({
        customer_id: body.customer_id,
        type: body.type,
        amount: body.amount,
        description: body.description,
        allow_overpayment: Boolean(body.allow_overpayment),
        idempotency_key: body.idempotency_key,
      });
      res.status(result.duplicate_prevented ? 200 : 201).json({ ok: true, data: result });
    } catch (err) {
      next(err);
    }
  });

  router.get('/transactions/:id', (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = parsePositiveInt(req.params.id);
      if (!id) {
        throw new LedgerError(400, 'INVALID_TRANSACTION_ID', 'Transaction ID must be a positive integer.');
      }
      const transaction = service.getTransactionById(id);
      res.json({ ok: true, data: transaction });
    } catch (err) {
      next(err);
    }
  });

  router.post('/transactions/:id/undo', (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = parsePositiveInt(req.params.id);
      if (!id) {
        throw new LedgerError(400, 'INVALID_TRANSACTION_ID', 'Transaction ID must be a positive integer.');
      }
      const body = req.body && typeof req.body === 'object' ? req.body : {};
      const result = service.undoTransaction(id, body.note);
      res.json({ ok: true, data: result });
    } catch (err) {
      next(err);
    }
  });

  router.get('/settings', (_req: Request, res: Response, next: NextFunction) => {
    try {
      const settings = service.getSettings();
      res.json({ ok: true, data: settings });
    } catch (err) {
      next(err);
    }
  });

  router.put('/settings', (req: Request, res: Response, next: NextFunction) => {
    try {
      const body = req.body && typeof req.body === 'object' ? req.body : {};
      const settings = service.updateSettings({
        shop_name: body.shop_name,
        preferred_language: body.preferred_language,
        speech_language: body.speech_language,
      });
      res.json({ ok: true, data: settings });
    } catch (err) {
      next(err);
    }
  });

  router.post('/demo/reset', (_req: Request, res: Response, next: NextFunction) => {
    try {
      const summary = service.resetDemoData();
      res.json({ ok: true, data: summary });
    } catch (err) {
      next(err);
    }
  });

  router.post('/demo/clear', (_req: Request, res: Response, next: NextFunction) => {
    try {
      const summary = service.clearDemoData();
      res.json({ ok: true, data: summary });
    } catch (err) {
      next(err);
    }
  });

  router.post('/reset', (_req: Request, res: Response, next: NextFunction) => {
    try {
      const summary = service.resetAllData();
      res.json({ ok: true, data: summary });
    } catch (err) {
      next(err);
    }
  });

  router.use((_req: Request, res: Response) => {
    res.status(404).json({
      ok: false,
      error: { code: 'NOT_FOUND', message: 'API endpoint not found.' },
    });
  });

  router.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof LedgerError) {
      res.status(err.statusCode).json({
        ok: false,
        error: {
          code: err.code,
          message: err.message,
          details: err.details,
        },
      });
      return;
    }

    if (err instanceof SyntaxError && 'status' in err) {
      res.status(400).json({
        ok: false,
        error: { code: 'INVALID_JSON', message: 'Request body must be valid JSON.' },
      });
      return;
    }

    console.error('[KAVI API Error]', err);
    res.status(500).json({
      ok: false,
      error: {
        code: 'INTERNAL_ERROR',
        message: 'An unexpected error occurred while processing the request.',
      },
    });
  });

  return router;
}
