import { buildApp } from './bff/app.js';

const app = buildApp({ logger: true });

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, () => {
    app.close().catch(error => { app.log.error(error); process.exitCode = 1; });
  });
}

try {
  await app.listen({ port: 3001, host: '0.0.0.0' });
} catch (error) {
  app.log.error(error);
  await app.close();
  process.exitCode = 1;
}
