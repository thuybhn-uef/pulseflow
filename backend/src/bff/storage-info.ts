import { tmpdir } from 'node:os';
import { isAbsolute, relative, resolve } from 'node:path';
import { DEFAULT_DATABASE_PATH } from '../infrastructure/db/database.js';

export function storageInfo(databasePath = DEFAULT_DATABASE_PATH, maintenance = true) {
  const path = resolve(databasePath);
  const temporary = [resolve('/tmp'), resolve(tmpdir())].some(root => {
    const child = relative(root, path);
    return child === '' || (!isAbsolute(child) && child !== '..' && !child.startsWith('../') && !child.startsWith('..\\'));
  });
  return { driver: 'sqlite' as const, persistent: databasePath !== ':memory:' && !temporary,
    maintenanceEnabled: databasePath !== ':memory:' && maintenance };
}
