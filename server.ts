import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { createDatabase } from './server/db.ts';
import { createExpressApp } from './server/app.ts';

async function startServer(): Promise<void> {
  const port = Number(process.env.PORT) || 3000;
  const isProduction = process.env.NODE_ENV === 'production';

  const db = createDatabase();
  const app = createExpressApp(db);

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    const indexPath = path.join(distDir, 'index.html');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('{*path}', (req, res, next) => {
        if (req.path.startsWith('/api')) {
          next();
          return;
        }
        if (fs.existsSync(indexPath)) {
          res.sendFile(indexPath);
        } else {
          res.status(404).send('Frontend build not found.');
        }
      });
    }
  }

  const server = app.listen(port, '0.0.0.0', () => {
    console.log(`KAVI server listening on http://0.0.0.0:${port} (${isProduction ? 'production' : 'development'})`);
  });

  const shutdown = (): void => {
    server.close(() => {
      db.close();
      process.exit(0);
    });
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

startServer().catch((err) => {
  console.error('Failed to start KAVI server:', err);
  process.exit(1);
});
