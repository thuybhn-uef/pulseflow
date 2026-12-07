import { describe, expect, it } from 'vitest';
import ts from 'typescript';
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const sourceRoot = fileURLToPath(new URL('../../../backend/src/', import.meta.url));
function files(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap(entry =>
    entry.isDirectory() ? files(join(directory, entry.name)) : entry.name.endsWith('.ts') ? [join(directory, entry.name)] : []);
}

function dependencies(file: string): string[] {
  return dependenciesInSource(readFileSync(file, 'utf8'), file);
}

function dependenciesInSource(source: string, file = 'guard-fixture.ts'): string[] {
  const result: string[] = [];
  const ast = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true);
  function visit(node: ts.Node): void {
    if ((ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) && node.moduleSpecifier && ts.isStringLiteral(node.moduleSpecifier)) result.push(node.moduleSpecifier.text);
    if (ts.isImportTypeNode(node) && ts.isLiteralTypeNode(node.argument) && ts.isStringLiteral(node.argument.literal)) result.push(node.argument.literal.text);
    if (ts.isImportEqualsDeclaration(node) && ts.isExternalModuleReference(node.moduleReference) && node.moduleReference.expression && ts.isStringLiteral(node.moduleReference.expression)) result.push(node.moduleReference.expression.text);
    if (ts.isCallExpression(node) && (node.expression.kind === ts.SyntaxKind.ImportKeyword || node.expression.getText(ast) === 'require')) {
      const argument = node.arguments[0];
      result.push(argument && ts.isStringLiteral(argument) ? argument.text : '<non-literal dependency>');
    }
    ts.forEachChild(node, visit);
  }
  visit(ast);
  return result;
}

describe('layer dependency rules (including type imports and re-exports)', () => {
  it('detects dependency forms that could bypass a simple import-text guard', () => {
    expect(dependenciesInSource(`
      import type { FastifyInstance } from 'fastify';
      export * from '../../infrastructure/db/database.js';
      type Driver = import('node:sqlite').DatabaseSync;
      const load = () => import('zod');
      const adapter = require('external-adapter');
      import oldAdapter = require('legacy-framework');
      const computed = require(moduleName);
    `)).toEqual(['fastify', '../../infrastructure/db/database.js', 'node:sqlite', 'zod', 'external-adapter', 'legacy-framework', '<non-literal dependency>']);
  });
  it.each([
    ['domain', ['domain']],
    ['application', ['application', 'domain']],
    ['infrastructure', ['infrastructure', 'domain']],
  ] as const)('%s depends only on permitted layers', (layer, permitted) => {
    const violations: string[] = [];
    for (const file of files(join(sourceRoot, layer))) {
      for (const dependency of dependencies(file)) {
        if (layer === 'infrastructure' && (dependency.startsWith('node:') || dependency === 'nodemailer')) continue;
        if (layer === 'application' && dependency === 'node:crypto') continue;
        const target = dependency.startsWith('.') ? relative(sourceRoot, resolve(dirname(file), dependency)).split(sep)[0] : dependency;
        if (!(permitted as readonly string[]).includes(target!)) violations.push(`${relative(sourceRoot, file)} -> ${dependency}`);
      }
    }
    expect(violations).toEqual([]);
  });

  it('keeps all V3 BFF routes, schemas and presenters independent from concrete persistence', () => {
    const violations = ['routes', 'presenters', 'schemas'].flatMap(directory => files(join(sourceRoot, 'bff', directory)))
      .flatMap(file => dependencies(file).filter(dependency => dependency.includes('infrastructure') || dependency === 'node:sqlite').map(dependency => `${file} -> ${dependency}`));
    expect(violations).toEqual([]);
  });

  it('keeps presenters free of HTTP frameworks and request schemas free of application commands', () => {
    const violations = files(join(sourceRoot, 'bff', 'presenters')).flatMap(file => dependencies(file)
      .filter(dependency => !dependency.startsWith('.') || dependency.includes('/routes/') || dependency.includes('/schemas/'))
      .map(dependency => `${file} -> ${dependency}`));
    const schemaViolations = files(join(sourceRoot, 'bff', 'schemas')).flatMap(file => dependencies(file)
      .filter(dependency => dependency !== 'zod' && !dependency.startsWith('./'))
      .map(dependency => `${file} -> ${dependency}`));
    expect([...violations, ...schemaViolations]).toEqual([]);
  });
});
