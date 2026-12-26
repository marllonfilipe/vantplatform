import test from 'node:test';
import assert from 'node:assert/strict';
import { FIRESTORE_COLLECTIONS } from '../src/persistence.mjs';

test('outbox usa somente collections conhecidas', () => {
  assert.ok(FIRESTORE_COLLECTIONS.includes('leads'));
  assert.ok(FIRESTORE_COLLECTIONS.includes('automation_attempts'));
  assert.equal(FIRESTORE_COLLECTIONS.includes('firestore_outbox'), false);
});
