import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { buildApp } from '../../../backend/src/bff/app.js';
import { storageInfo } from '../../../backend/src/bff/storage-info.js';

const apps: ReturnType<typeof buildApp>[] = [];
const directories: string[] = [];
afterEach(async () => {
  await Promise.all(apps.splice(0).map(app => app.close()));
  for (const directory of directories.splice(0)) rmSync(directory, { recursive: true, force: true });
});

describe('V13 health storage metadata', () => {
  it.each([undefined, true, false])('reports memory as nonpersistent with maintenance disabled even when requested: %s', async maintenance => {
    const app = buildApp({ databasePath: ':memory:', seed: false, ...maintenance === undefined ? {} : { maintenance } });
    apps.push(app);
    const response = await app.inject({ method: 'GET', url: '/bff/v1/health' });
    expect(response.statusCode).toBe(200);
    expect(response.json().data).toMatchObject({ status: 'healthy', database: 'ok',
      storage: { driver: 'sqlite', persistent: false, maintenanceEnabled: false },
      service: 'pulseflow-bff', layers: { infrastructure: 'sqlite-ready' } });
  });

  it.each([true, false])('reports temporary files accurately, with configured maintenance %s', async maintenance => {
    const directory = mkdtempSync(join(tmpdir(), 'pulseflow-v13-health-'));
    directories.push(directory);
    const app = buildApp({ databasePath: join(directory, 'test.sqlite'), seed: false, sessionSecret: 'health-storage-secret', maintenance });
    apps.push(app);
    const response = await app.inject({ method: 'GET', url: '/bff/v1/health' });
    expect(response.statusCode).toBe(200);
    expect(response.json().data.storage).toEqual({ driver: 'sqlite', persistent: false, maintenanceEnabled: maintenance });
  });

  it('reports a file outside temporary directories as persistent', async () => {
    const directory = mkdtempSync(resolve('tests/pulseflow-v13-health-'));
    directories.push(directory);
    const app = buildApp({ databasePath: join(directory, 'test.sqlite'), seed: false, sessionSecret: 'persistent-health-secret' });
    apps.push(app);
    const response = await app.inject({ method: 'GET', url: '/bff/v1/health' });
    expect(response.statusCode).toBe(200);
    expect(response.json().data.storage).toEqual({ driver: 'sqlite', persistent: true, maintenanceEnabled: true });
  });

  it('uses directory containment, normalized paths and the default database location', () => {
    expect(storageInfo()).toEqual({ driver: 'sqlite', persistent: true, maintenanceEnabled: true });
    expect(storageInfo(join('/tmp', 'app', 'test.sqlite')).persistent).toBe(false);
    expect(storageInfo(join(tmpdir(), 'app', 'test.sqlite')).persistent).toBe(false);
    expect(storageInfo(join('/tmp-neighbor', 'test.sqlite')).persistent).toBe(true);
    expect(storageInfo(join('/tmp', '..', 'data', 'test.sqlite')).persistent).toBe(true);
    expect(storageInfo(tmpdir()).persistent).toBe(false);
  });
});
