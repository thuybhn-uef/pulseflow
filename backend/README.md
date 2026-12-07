# PulseFlow backend

Node 24 TypeScript backend for the locked specification in `../docs/`. All nine `/bff/v1/*` endpoints run through Fastify on port **3001**. The BFF validates incoming requests and outgoing view models with Zod and returns the exact `{ ok, data, meta, error }` envelope. Both frontend development origins on port 3000 have CORS access.

## Run

From `backend/`:

```sh
npm install
npm run build
npm test
npm start
```

`npm run dev` starts the TypeScript watch server. In Windows PowerShell with script execution disabled, use `npm.cmd` for these commands. From the repository root, the existing `dev:backend`, `build:backend` and `test:backend` scripts also work.

## Boundaries and persistence

- `src/domain/`: immutable seven-drink catalog, entities, repository ports, hydration calculations, five-hour caffeine half-life and energy score; pure TypeScript without external imports.
- `src/application/`: commands and read use cases using injected ports, clocks and IDs; no HTTP or SQL dependencies.
- `src/infrastructure/`: versioned SQLite migrations, transactional reset, repository implementations and one-time demo seed.
- `src/bff/`: composition root, HTTP validation, standardized errors, CORS and separate Dashboard, Landing and LiveActivity presenters. Each write returns both updated surfaces from one computed snapshot.

The SQLite file is `backend/data/pulseflow.sqlite`, independent of the current working directory and preserved across restarts. The database and build/dependency artifacts are gitignored. `buildApp({ databasePath: ':memory:' })` creates an isolated test database; `seed: false` disables the demo seed. Closing the Fastify app closes its database.

The first database initialization seeds six previous local days of completed hydration for `demo-user`. Today's logs start empty. A durable seed marker prevents historical logs from being restored after deletion or on restart. Other users start with empty history and default settings.

## Time and demo conventions

The contract supplies an optional `x-user-id` identity header, with `demo-user` as the default. This is the demo's identity selector, not an authenticated account system. Every repository read, write, Undo and reset is scoped to that identity.

Calendar days and `HH:mm` settings use the server's local timezone; timestamps in responses are ISO-8601 UTC. Set the server process timezone consistently for a deployment. Bedtime projections use the next occurrence of the configured bedtime. The recommended caffeine cutoff assumes a standard 125mg coffee must decay to at most 50mg by bedtime, using the same five-hour half-life; for `23:00`, this is `16:23` (rounded down to the minute). These are implementation conventions for calculations the contract does not further specify.

The eye-break and drink-reminder session starts at the user's first dashboard or surface read on the current day. Countdown values decrease across later reads, clamp at zero, and restart from a recorded eye break or drink. A server restart begins a new session for users without a corresponding log. The dashboard streak is the trailing seven local dates ending today; Dynamic Island maps those seven days into the required Monday-to-Sunday order.

Active caffeine includes historical intakes, so midnight does not remove caffeine still in the body. Today-only hydration, total logged caffeine and eye breaks use half-open local calendar ranges. Reset deletes today's intakes and breaks atomically, retaining settings and other days.

## Verification

`npm test` runs domain and architecture guards in `../tests/unit/domain/`, real SQLite use-case tests in `../tests/integration/application/`, and all-nine-endpoint HTTP contracts in `../tests/contract/bff/`. Coverage includes exact field names, model synchronization, catalog math, caffeine threshold boundaries, elapsed time, date rollover, validation limits, CORS, identity isolation, SQL parameter binding, sanitized failures, reset rollback, seed idempotency and file persistence across reopen.
