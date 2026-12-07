# PulseFlow backend

Node 24 TypeScript backend for the locked specification in `../docs/`. All ten `/bff/v1/*` endpoints run through Fastify on port **3001**. The BFF validates incoming requests and outgoing view models with Zod and returns the exact `{ ok, data, meta, error }` envelope. Localhost and 127.0.0.1 frontend origins on ports 3000 and 3005 have CORS access.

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

- `src/domain/`: immutable twelve-drink VN/global catalog, entities, repository ports, hydration estimates, three caffeine half-life scenarios, waking-hour rhythm and Otti companion rules; pure TypeScript without external imports.
- `src/application/`: commands and read use cases using injected ports, clocks and IDs; no HTTP or SQL dependencies.
- `src/infrastructure/`: versioned SQLite migrations, atomic activity/reward writes, transactional reset, repository implementations and one-time demo seed.
- `src/bff/`: composition root, HTTP validation, standardized errors, CORS and separate Dashboard, Landing and LiveActivity presenters. Each write returns both updated surfaces from one computed snapshot.

The SQLite file is `backend/data/pulseflow.sqlite`, independent of the current working directory and preserved across restarts. The database and build/dependency artifacts are gitignored. `buildApp({ databasePath: ':memory:' })` creates an isolated test database; `seed: false` disables the demo seed. Closing the Fastify app closes its database.

The first database initialization seeds six previous local days of completed hydration for `demo-user`. Today's logs start empty. A durable seed marker prevents historical logs from being restored after deletion or on restart. Other users start with empty history and default settings.

## Time and demo conventions

The contract supplies an optional `x-user-id` identity header, with `demo-user` as the default. This is the demo's identity selector, not an authenticated account system. Every repository read, write, Undo and reset is scoped to that identity.

Calendar days and `HH:mm` settings use the server's local timezone; timestamps in responses are ISO-8601 UTC. Set the server process timezone consistently for a deployment. Bedtime projections use the next occurrence of the configured bedtime. The caffeine cutoff adds a reference 125mg dose to existing caffeine and finds the latest time that leaves at most 50mg at bedtime under the typical five-hour model. With no residual caffeine and a `23:00` bedtime, this is `16:23` (rounded down to the minute). If no extra dose fits the bedtime budget, the cutoff is `00:00` with `cutoffPassed: true`. The fast/typical/slow estimates use half-lives of 3.5/5/7 hours; they do not measure metabolism or guarantee sleep.

The eye-break and drink-reminder session starts at the user's first dashboard or surface read on the current day. Countdown values decrease across later reads, clamp at zero, and restart from a recorded eye break or drink. A server restart begins a new session for users without a corresponding log. The dashboard streak is the trailing seven local dates ending today; Dynamic Island maps those seven days into the required Monday-to-Sunday order.

Active caffeine includes historical intakes, so midnight does not remove caffeine still in the body. Today-only hydration, total logged caffeine and eye breaks use half-open local calendar ranges. Reset deletes today's intakes and breaks atomically, retaining settings, other days, Otti shells, accessories and daily reward counters.

## Verification

`npm test` runs domain and architecture guards in `../tests/unit/domain/`, real SQLite use-case tests in `../tests/integration/application/`, and all-ten-endpoint HTTP contracts in `../tests/contract/bff/`. Coverage includes exact field names, model synchronization, catalog math, caffeine threshold boundaries, elapsed time, date rollover, validation limits, CORS, identity isolation, SQL parameter binding, sanitized failures, reset rollback, seed idempotency and file persistence across reopen.

## V2 companion and logging

New users start with a 2200ml goal, `wakeTime: "07:30"`, `onboardingCompleted: false`, and 20 spendable shells. The initial gift does not count as earned XP. Each valid drink earns 5 shells up to 40 per action day; each eye break lasting at least 20 seconds earns 10 up to 80 per action day. Shorter valid eye-break records remain supported without awarding shells. Undo and Reset retain the counters so they cannot bypass daily caps.

`POST /bff/v1/companion/accessories` unlocks and auto-equips an accessory or equips an owned item. Repeated unlocks never charge twice. Spending shells does not reduce earned XP or level. Dashboard responses include the full companion; Live Activity includes its compact summary.

Optional `loggedAt` accepts ISO-8601 timestamps with a UTC marker or explicit offset, normalizes them to UTC, and rejects future times. Backdated activity affects the corresponding calendar day's hydration/caffeine totals; shell caps belong to the day the logging action occurs.

Rhythm compares hydration and eye breaks to elapsed waking hours. Empty early mornings show `No Data Yet`. Caffeine caution always produces `Caffeine Caution` and caps the score at 60, regardless of hydration or eye-break points.

Migration V2 adds settings columns and companion persistence transactionally. Existing saved water goals and preferences remain unchanged; new users receive the V2 defaults. Coordinator confirmed that cookie sessions, IANA timezone and idempotency keys are deferred to V2.1; this implementation preserves the locked V2 identity/header contract.
