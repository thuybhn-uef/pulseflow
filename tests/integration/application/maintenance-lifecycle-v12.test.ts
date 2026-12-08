import { mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { buildApp } from '../../../backend/src/bff/app.js';
import { openDatabase } from '../../../backend/src/infrastructure/db/database.js';
import { SqliteDataMaintenance } from '../../../backend/src/infrastructure/db/maintenance.js';
import { seedOtp } from '../../support/v12-db.js';

const directories: string[] = [];
const apps: ReturnType<typeof buildApp>[] = [];
afterEach(async () => {
  await Promise.all(apps.splice(0).map(app => app.close()));
  vi.useRealTimers();
  for (const directory of directories.splice(0)) rmSync(directory, { recursive: true, force: true });
});
function databasePath(): string {
  const directory = mkdtempSync(join(tmpdir(), 'pulseflow-v12-maintenance-'));
  directories.push(directory);
  return join(directory, 'test.sqlite');
}

describe('V12 maintenance startup, interval and shutdown', () => {
  it('checkpoints a file-backed WAL database outside its data transaction', () => {
    const db = openDatabase(databasePath());
    try {
      seedOtp(db, 'old', '2026-01-01T00:00:00.000Z');
      expect(new SqliteDataMaintenance(db).runOnce(new Date('2026-12-08T12:00:00Z')))
        .toMatchObject({ expiredOtpsDeleted: 1, walCheckpointed: true });
    } finally { db.close(); }
  });

  it('runs after startup and every six hours with unref timers, then clears both on close', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'] });
    const timeouts = vi.spyOn(globalThis, 'setTimeout');
    const intervals = vi.spyOn(globalThis, 'setInterval');
    const clearTimeoutSpy = vi.spyOn(globalThis, 'clearTimeout');
    const clearIntervalSpy = vi.spyOn(globalThis, 'clearInterval');
    const app = buildApp({ databasePath: databasePath(), seed: false, sessionSecret: 'maintenance-lifecycle-secret' });
    apps.push(app);
    const run = vi.spyOn(app.maintenance, 'runOnce');
    await app.ready();
    const timeoutIndex = timeouts.mock.calls.findIndex(call => call[1] === 1000);
    const intervalIndex = intervals.mock.calls.findIndex(call => call[1] === 6 * 60 * 60_000);
    const timeout = timeouts.mock.results[timeoutIndex]!.value;
    const interval = intervals.mock.results[intervalIndex]!.value;
    expect(timeout.hasRef()).toBe(false);
    expect(interval.hasRef()).toBe(false);
    expect(run).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1000);
    expect(run).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(6 * 60 * 60_000 - 1000);
    expect(run).toHaveBeenCalledTimes(2);
    await app.close();
    apps.splice(apps.indexOf(app), 1);
    expect(clearTimeoutSpy).toHaveBeenCalledWith(timeout);
    expect(clearIntervalSpy).toHaveBeenCalledWith(interval);
    await vi.advanceTimersByTimeAsync(6 * 60 * 60_000);
    expect(run).toHaveBeenCalledTimes(2);
  });

  it.each([
    { databasePath: ':memory:' },
    { databasePath: ':memory:', maintenance: true },
    { maintenance: false },
  ])('does not schedule maintenance when disabled or in memory: %j', async options => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'] });
    const app = buildApp({ databasePath: databasePath(), seed: false, sessionSecret: 'maintenance-disabled-secret', ...options });
    apps.push(app);
    const run = vi.spyOn(app.maintenance, 'runOnce');
    await app.ready();
    await vi.advanceTimersByTimeAsync(6 * 60 * 60_000);
    expect(run).not.toHaveBeenCalled();
  });
});
