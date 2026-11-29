import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import type Database from 'better-sqlite3';
import { LedgerService } from './services/ledgerService.ts';
import { createApiRouter } from './routes/api.ts';

function getAllowedOrigins(): Set<string> {
  const allowed = new Set<string>([
    'http://localhost:3000',
    'http://127.0.0.1:3000',
  ]);
  if (process.env.APP_URL) {
    allowed.add(process.env.APP_URL.replace(/\/$/, ''));
  }
  if (process.env.ALLOWED_ORIGINS) {
    for (const item of process.env.ALLOWED_ORIGINS.split(',')) {
      const trimmed = item.trim().replace(/\/$/, '');
      if (trimmed) {
        allowed.add(trimmed);
      }
    }
  }
  return allowed;
}

export function createExpressApp(db: Database.Database): express.Express {
  const app = express();
  const service = new LedgerService(db);
  const allowedOrigins = getAllowedOrigins();

  app.disable('x-powered-by');
  app.use(express.json({ limit: '256kb' }));

  app.use((req: Request, res: Response, next: NextFunction) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');

    const origin = req.headers.origin;
    const host = req.headers.host;
    if (origin) {
      const normalizedOrigin = origin.replace(/\/$/, '');
      const sameHost = host ? normalizedOrigin === `https://${host}` || normalizedOrigin === `http://${host}` : false;
      if (sameHost || allowedOrigins.has(normalizedOrigin)) {
        res.setHeader('Access-Control-Allow-Origin', normalizedOrigin);
        res.setHeader('Vary', 'Origin');
        res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
        res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
      }
    }

    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }

    next();
  });

  app.use('/api', createApiRouter(service));

  return app;
}
