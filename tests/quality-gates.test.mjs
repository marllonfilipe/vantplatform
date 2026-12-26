import test from 'node:test';
import assert from 'node:assert/strict';
import { cutoverPreflight, inspectMigrationReport, inspectValidationReport } from '../src/validation.mjs';

test('reprova migração com erro ou divergência', () => {
  const result = inspectMigrationReport({
    errors: [],
    tenants: [{ tenantId: 't', tables: [{ table: 'leads', expected: 2, written: 1, status: 'divergent' }] }]
  });
  assert.equal(result.status, 'failed');
  assert.ok(result.failures.length);
});

test('aprova somente validação completa', () => {
  const result = inspectValidationReport({
    errors: [],
    checks: [{ name: 'tenant/leads', status: 'passed' }]
  });
  assert.equal(result.status, 'passed');
});

test('cutover permanece bloqueado sem aprovação e dependências resolvidas', () => {
  const result = cutoverPreflight({
    env: { FIREBASE_ENABLED: 'true' },
    migrationReport: null,
    validationReport: null,
    dependencyReport: { postgresActive: true, localStorageActive: true }
  });
  assert.equal(result.ready, false);
  assert.ok(result.failures.includes('approval'));
  assert.ok(result.failures.includes('postgres-dependencies'));
});
