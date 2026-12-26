import test from 'node:test';
import assert from 'node:assert/strict';
import {
  FIRESTORE_COLLECTIONS,
  assertTenantId,
  tenantCollectionPath,
  tenantDocumentPath
} from '../src/persistence.mjs';

const tenant = '11111111-1111-4111-8111-111111111111';

test('mantém o escopo de tenant em todos os caminhos Firestore', () => {
  assert.equal(tenantCollectionPath(tenant, 'leads'), 'tenants/' + tenant + '/leads');
  assert.equal(
    tenantDocumentPath(tenant, 'leads', 'lead_123'),
    'tenants/' + tenant + '/leads/lead_123'
  );
});

test('rejeita tenant, collection e documento inválidos', () => {
  assert.throws(() => assertTenantId('outro'), /Tenant inválido/);
  assert.throws(() => tenantCollectionPath(tenant, 'unknown'), /não permitida/);
  assert.throws(() => tenantDocumentPath(tenant, 'leads', 'a/b'), /ID do documento inválido/);
});

test('o inventário de collections não cria uma collection fora da arquitetura', () => {
  assert.ok(FIRESTORE_COLLECTIONS.includes('sessions'));
  assert.ok(FIRESTORE_COLLECTIONS.includes('automation_attempts'));
  assert.equal(new Set(FIRESTORE_COLLECTIONS).size, FIRESTORE_COLLECTIONS.length);
});
