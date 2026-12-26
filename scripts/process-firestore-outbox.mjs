import pg from 'pg';
import { createHash, randomUUID } from 'node:crypto';
import { setTimeout as wait } from 'node:timers/promises';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { createFirebase, isFirebaseEnabled } from '../src/firebase.mjs';
import { FIRESTORE_COLLECTIONS, assertTenantId } from '../src/persistence.mjs';

const PAGE_SIZE = Math.min(Number(process.env.OUTBOX_BATCH_SIZE || 400), 400);
const defaultOnce = process.argv.includes('--once') || process.env.OUTBOX_ONCE === 'true';
const tables = new Set(FIRESTORE_COLLECTIONS);

function documentId(value) {
  const raw = String(value);
  if (/^[A-Za-z0-9_-]{1,120}$/.test(raw)) return raw;
  return 'key-' + createHash('sha256').update(raw).digest('hex');
}

function documentFrom(row) {
  const payload = row.payload && typeof row.payload === 'object' ? row.payload : {};
  return {
    ...payload,
    tenantId: row.tenant_id,
    sourceTable: row.table_name,
    sourceKey: row.record_key,
    outboxId: String(row.id),
    mirroredAt: new Date()
  };
}

function documentRef(firestore, row) {
  if (row.table_name === 'tenants') return firestore.collection('tenants').doc(row.tenant_id);
  return firestore.collection('tenants').doc(row.tenant_id)
    .collection(row.table_name).doc(documentId(row.record_key));
}

async function claim(client) {
  const token = randomUUID();
  await client.query('BEGIN');
  try {
    const result = await client.query(
      `WITH candidates AS (
        SELECT id FROM vant.firestore_outbox
        WHERE published_at IS NULL
          AND (claimed_at IS NULL OR claimed_at < now() - interval '5 minutes')
        ORDER BY id
        LIMIT $1
        FOR UPDATE SKIP LOCKED
      )
      UPDATE vant.firestore_outbox item
         SET claimed_at=now(), claim_token=$2, attempts=attempts+1
        FROM candidates
       WHERE item.id=candidates.id
      RETURNING item.*`,
      [PAGE_SIZE, token]
    );
    await client.query('COMMIT');
    return { token, rows: result.rows };
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  }
}

async function markPublished(client, ids, token) {
  if (!ids.length) return;
  await client.query(
    'UPDATE vant.firestore_outbox SET published_at=now(),claimed_at=NULL,claim_token=NULL,last_error=NULL WHERE id=ANY($1::bigint[]) AND claim_token=$2',
    [ids, token]
  );
}

async function markFailed(client, ids, token, error) {
  if (!ids.length) return;
  await client.query(
    'UPDATE vant.firestore_outbox SET claimed_at=NULL,claim_token=NULL,last_error=$3 WHERE id=ANY($1::bigint[]) AND claim_token=$2',
    [ids, token, String(error.message || error).slice(0, 2000)]
  );
}

async function processBatch(client, firestore, batch) {
  const valid = [];
  const invalid = [];
  for (const row of batch.rows) {
    try {
      assertTenantId(row.tenant_id);
      const allowed = row.table_name === 'tenants' || tables.has(row.table_name);
      if (!allowed || row.table_name === 'migration_runs') {
        throw new Error('Collection não permitida: ' + row.table_name);
      }
      documentId(row.record_key);
      valid.push(row);
    } catch (error) {
      invalid.push({ row, error });
    }
  }
  for (const item of invalid) {
    await markFailed(client, [item.row.id], batch.token, item.error);
  }
  if (!valid.length) return;

  const firestoreBatch = firestore.batch();
  const published = [];
  for (const row of valid) {
    const ref = documentRef(firestore, row);
    if (row.operation === 'D') firestoreBatch.delete(ref);
    else firestoreBatch.set(ref, documentFrom(row), { merge: false });
    published.push(row.id);
  }
  try {
    await firestoreBatch.commit();
    await markPublished(client, published, batch.token);
  } catch (error) {
    await markFailed(client, published, batch.token, error);
  }
}

export async function processOutbox({
  databaseUrl = process.env.OUTBOX_DATABASE_URL || process.env.DATABASE_URL,
  once = defaultOnce
} = {}) {
  if (!databaseUrl) throw new Error('Defina OUTBOX_DATABASE_URL ou DATABASE_URL.');
  if (!isFirebaseEnabled()) throw new Error('Habilite o Firebase para processar a outbox.');
  const firebase = createFirebase();
  const client = new pg.Client({ connectionString: databaseUrl });
  await client.connect();
  try {
    do {
      const batch = await claim(client);
      if (batch.rows.length) await processBatch(client, firebase.firestore, batch);
      if (!batch.rows.length && !once) await wait(1000);
      if (!batch.rows.length && once) break;
    } while (!once);
  } finally {
    await client.end();
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  await processOutbox();
}
