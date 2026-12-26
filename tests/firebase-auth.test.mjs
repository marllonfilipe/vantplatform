import test from 'node:test';
import assert from 'node:assert/strict';
import { authBackend, normalizeEmail } from '../src/firebase-auth.mjs';

test('normaliza e-mail sem expor credenciais', () => {
  assert.equal(normalizeEmail('  User@Example.COM '), 'user@example.com');
  assert.equal(normalizeEmail(null), '');
});

test('mantém legacy como padrão e rejeita backend desconhecido', () => {
  assert.equal(authBackend({}), 'legacy');
  assert.equal(authBackend({ AUTH_BACKEND: 'dual' }), 'dual');
  assert.throws(() => authBackend({ AUTH_BACKEND: 'other' }), /AUTH_BACKEND inválido/);
});
