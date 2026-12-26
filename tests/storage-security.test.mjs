import test from 'node:test';
import assert from 'node:assert/strict';
import { privateStoragePath } from '../src/firebase-storage.mjs';
import { assertTenantAccess, canWriteTenant, verifySignedPayload } from '../src/security-policy.mjs';

const tenant = '11111111-1111-4111-8111-111111111111';
const other = '22222222-2222-4222-8222-222222222222';

test('Storage mantém o caminho privado dentro do tenant', () => {
  assert.equal(privateStoragePath(tenant, '33333333-3333-4333-8333-333333333333'),
    'tenants/' + tenant + '/files/33333333-3333-4333-8333-333333333333');
  assert.throws(() => privateStoragePath(tenant, '../escape'), /Identificador/);
});

test('bloqueia autorização cruzada e limita escrita por papel', () => {
  assert.equal(assertTenantAccess(tenant, tenant), true);
  assert.throws(() => assertTenantAccess(tenant, other), /entre tenants/);
  assert.equal(canWriteTenant('owner'), true);
  assert.equal(canWriteTenant('member'), false);
});

test('aceita apenas assinatura HMAC recente', () => {
  const payload = '{"event":"test"}';
  const timestamp = Date.now();
  const { createHmac } = await import('node:crypto');
  const signature = createHmac('sha256', 'secret').update(timestamp + '.' + payload).digest('hex');
  assert.equal(verifySignedPayload({ payload, signature, secret: 'secret', timestamp }), true);
  assert.equal(verifySignedPayload({ payload, signature, secret: 'secret', timestamp: timestamp - 3600000 }), false);
});
