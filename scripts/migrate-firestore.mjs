import pg from 'pg';
import { createHash, randomUUID } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { createFirebase, isFirebaseEnabled } from '../src/firebase.mjs';
import { assertTenantId, FIRESTORE_COLLECTIONS } from '../src/persistence.mjs';

const { Client } = pg;
const PAGE_SIZE = 400;
const MAX_DOCUMENT_BYTES = 900 * 1024;
const TENANT_TABLE = 'tenants';
const TABLES = Object.freeze([
  'members', 'teams', 'team_members', 'invitations', 'sessions', 'audit',
  'rate_limits', 'business_units', 'pipelines', 'stages', 'accounts',
  'contacts', 'leads', 'deals', 'activities', 'crm_history', 'lead_files',
  'lead_score_state', 'conversations', 'wa_instances', 'wa_messages',
  'wa_notes', 'wa_outbox', 'wa_receipts', 'documents', 'document_chunks',
  'core_runs', 'inference_batches', 'meeting_briefs', 'meeting_minutes',
  'recommendations', 'automation_flows', 'automation_versions',
  'automation_starts', 'automation_attempts', 'jobs', 'notifications',
  'prospect_targets', 'prospect_profiles', 'prospect_account_sources',
  'prospect_people', 'prospect_person_history', 'prospect_fits',
  'prospect_briefs', 'prospect_enrichments', 'prospect_conversions',
  'revenue_goals', 'billing_plans', 'plan_assignments',
  'subscription_requests', 'integration_secrets', 'smtp_diagnostics',
  'agent_controls', 'agent_control_history', 'agent_proposals'
]);

function envFlag(name) {
  return process.env[name] === 'true' || process.argv.includes('--' + name.toLowerCase().replaceAll('_', '-'));
}

function safeDocumentId(values) {
  const raw = values.length === 1 ? String(values[0]) : values.map(String).join('--');
  if (/^[A-Za-z0-9_-]{1,120}$/.test(raw)) return raw;
  const digest = createHash('sha256').update(JSON.stringify(values)).digest('hex');
  return 'key-' + digest;
}

function firestoreValue(value) {
  if (value === undefined) return undefined;
  if (typeof value === 'bigint') return value.toString();
  if (value instanceof Date || Buffer.isBuffer(value)) return value;
  if (Array.isArray(value)) return value.map(firestoreValue);
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value)
      .filter(([, item]) => item !== undefined)
      .map(([key, item]) => [key, firestoreValue(item)]));
  }
  return value;
}

function serializedSize(value) {
  return Buffer.byteLength(JSON.stringify(value, (_, item) =>
    Buffer.isBuffer(item) ? item.toString('base64') : item));
}

async function columns(client, table) {
  const result = await client.query(
    'SELECT column_name FROM information_schema.columns WHERE table_schema=$1 AND table_name=$2 ORDER BY ordinal_position',
    ['vant', table]
  );
  if (!result.rowCount) throw new Error('Tabela não encontrada: ' + table);
  return result.rows.map(row => row.column_name);
}

async function primaryKey(client, table) {
  const result = await client.query(
    'SELECT kcu.column_name FROM information_schema.table_constraints tc JOIN information_schema.key_column_usage kcu ON kcu.constraint_name=tc.constraint_name AND kcu.table_schema=tc.table_schema WHERE tc.table_schema=$1 AND tc.table_name=$2 AND tc.constraint_type=$3 ORDER BY kcu.ordinal_position',
    ['vant', table, 'PRIMARY KEY']
  );
  if (!result.rowCount) throw new Error('Tabela sem chave primária: ' + table);
  return result.rows.map(row => row.column_name);
}

function documentFor(table, row, keyColumns, tenantId) {
  const keyValues = keyColumns.map(column => row[column]);
  const id = safeDocumentId(keyValues);
  const document = firestoreValue({
    ...row,
    tenantId,
    sourceTable: table,
    sourceKey: Object.fromEntries(keyColumns.map((column, index) => [column, keyValues[index]]))
  });
  if (serializedSize(document) > MAX_DOCUMENT_BYTES) {
    throw new Error(table + '/' + id + ' excede o limite seguro de documento Firestore.');
  }
  return { id, document };
}

async function writeRun(firestore, tenantId, runId, data) {
  const ref = firestore.collection('tenants').doc(tenantId)
    .collection('migration_runs').doc(runId);
  await ref.set({ tenantId, runId, ...data, updatedAt: new Date() }, { merge: true });
}

async function migrateTable({ client, firestore, tenantId, runId, table, dryRun }) {
  const cols = await columns(client, table);
  const keys = await primaryKey(client, table);
  if (!cols.includes('tenant_id')) {
    throw new Error('Tabela sem tenant_id, fora do escopo seguro: ' + table);
  }

  const count = await client.query(
    'SELECT count(*)::bigint AS count FROM vant."' + table + '" WHERE tenant_id=$1',
    [tenantId]
  );
  const expected = Number(count.rows[0].count);
  let offset = 0;
  let written = 0;

  await client.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
  try {
    while (offset < expected) {
      const page = await client.query(
        'SELECT * FROM vant."' + table + '" WHERE tenant_id=$1 ORDER BY ' +
        keys.map(column => '"' + column + '"').join(', ') +
        ' LIMIT $2 OFFSET $3',
        [tenantId, PAGE_SIZE, offset]
      );
      if (!page.rowCount) break;
      if (dryRun) {
        written += page.rowCount;
      } else {
        let batch = firestore.batch();
        let batchSize = 0;
        for (const row of page.rows) {
          const { id, document } = documentFor(table, row, keys, tenantId);
          batch.set(
            firestore.collection('tenants').doc(tenantId).collection(table).doc(id),
            document,
            { merge: false }
          );
          batchSize++;
          if (batchSize === PAGE_SIZE) {
            await batch.commit();
            batch = firestore.batch();
            batchSize = 0;
          }
        }
        if (batchSize) await batch.commit();
        written += page.rowCount;
      }
      offset += page.rowCount;
    }
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  }

  const status = { table, expected, written, status: expected === written ? 'complete' : 'divergent' };
  if (!dryRun) await writeRun(firestore, tenantId, runId, { tables: { [table]: status } });
  return status;
}

export async function runMigration({
  databaseUrl = process.env.MIGRATION_DATABASE_URL || process.env.ADMIN_DATABASE_URL || process.env.DATABASE_URL,
  tenantId = process.env.MIGRATION_TENANT_ID,
  dryRun = envFlag('MIGRATION_DRY_RUN'),
  reportFile = process.env.MIGRATION_REPORT_FILE || './migration-reports/firestore-migration-report.json'
} = {}) {
  if (!databaseUrl) throw new Error('Defina MIGRATION_DATABASE_URL, ADMIN_DATABASE_URL ou DATABASE_URL.');
  if (!isFirebaseEnabled()) throw new Error('Habilite o Firebase antes da migração.');
  if (!FIRESTORE_COLLECTIONS.includes('migration_runs')) {
    throw new Error('Collection migration_runs ausente da arquitetura.');
  }
  const firebase = createFirebase();
  const client = new Client({ connectionString: databaseUrl });
  const runId = randomUUID();
  const report = { runId, startedAt: new Date().toISOString(), dryRun, tenants: [], errors: [] };
  await client.connect();

  try {
    const tenants = tenantId
      ? [{ id: assertTenantId(tenantId) }]
      : (await client.query('SELECT id FROM vant.tenants ORDER BY id')).rows;
    for (const tenant of tenants) {
      const currentTenant = assertTenantId(String(tenant.id));
      const tenantResult = { tenantId: currentTenant, tables: [] };
      const tenantRow = await client.query(
        'SELECT * FROM vant."tenants" WHERE id=$1',
        [currentTenant]
      );
      if (!tenantRow.rowCount) throw new Error('Tenant não encontrado: ' + currentTenant);
      if (!dryRun) {
        const root = documentFor(TENANT_TABLE, tenantRow.rows[0], ['id'], currentTenant).document;
        await firebase.firestore.collection('tenants').doc(currentTenant).set(root, { merge: false });
      }
      for (const table of TABLES) {
        try {
          tenantResult.tables.push(await migrateTable({
            client, firestore: firebase.firestore, tenantId: currentTenant, runId, table, dryRun
          }));
        } catch (error) {
          const failure = { tenantId: currentTenant, table, message: error.message };
          report.errors.push(failure);
          tenantResult.tables.push({ table, status: 'error', message: error.message });
          if (!dryRun) await writeRun(firebase.firestore, currentTenant, runId, { tables: { [table]: tenantResult.tables.at(-1) } });
        }
      }
      report.tenants.push(tenantResult);
    }
  } finally {
    await client.end();
    report.finishedAt = new Date().toISOString();
    const reportPath = resolve(reportFile);
    await mkdir(dirname(reportPath), { recursive: true });
    await writeFile(reportPath, JSON.stringify(report, null, 2));
  }
  if (report.errors.length) throw new Error('Migração concluída com divergências. Consulte ' + reportFile);
  return report;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const report = await runMigration();
  console.log(JSON.stringify({ runId: report.runId, reportFile: process.env.MIGRATION_REPORT_FILE || './migration-reports/firestore-migration-report.json' }));
}
