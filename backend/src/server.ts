import { buildApp } from './bff/app.js';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

try { process.loadEnvFile(path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '.env')); } catch { /* Optional local configuration. */ }

const app = buildApp({ logger: true, ...(process.env.DATABASE_PATH ? { databasePath: process.env.DATABASE_PATH } : {}) });

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, () => {
    app.close().catch(error => { app.log.error(error); process.exitCode = 1; });
  });
}

try {
  const port = Number(process.env.PORT || 3001);
  await app.listen({ port, host: process.env.HOST || '0.0.0.0' });
} catch (error) {
  app.log.error(error);
  await app.close();
  process.exitCode = 1;
}
