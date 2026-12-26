import pg from 'pg';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { createFirebase, isFirebaseEnabled } from '../src/firebase.mjs';
import { inspectMigrationReport } from '../src/validation.mjs';
import { createHash } from 'node:crypto';

const TABLES = [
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
];

function documentId(values) {
  const raw = values.length === 1 ? String(values[0]) : values.map(String).join('--');
  if (/^[A-Za-z0-9_-]{1,120}$/.test(raw)) return raw;
  return 'key-' + createHash('sha256').update(JSON.stringify(values)).digest('hex');
}

async function primaryKey(client, table) {
  const result = await client.query(
    'SELECT kcu.column_name FROM information_schema.table_constraints tc JOIN information_schema.key_column_usage kcu ON kcu.constraint_name=tc.constraint_name AND kcu.table_schema=tc.table_schema WHERE tc.table_schema=$1 AND tc.table_name=$2 AND tc.constraint_type=$3 ORDER BY kcu.ordinal_position',
    ['vant', table, 'PRIMARY KEY']
  );
  return result.rows.map(row => row.column_name);
}

export async function validateFirestore({
  databaseUrl = process.env.MIGRATION_DATABASE_URL || process.env.ADMIN_DATABASE_URL || process.env.DATABASE_URL,
  migrationReportFile = process.env.MIGRATION_REPORT_FILE || './migration-reports/firestore-migration-report.json',
  outputFile = process.env.MIGRATION_VALIDATION_REPORT_FILE || './migration-reports/firestore-validation-report.json'
} = {}) {
  if (!databaseUrl) throw new Error('Defina a conexão de validação PostgreSQL.');
  if (!isFirebaseEnabled()) throw new Error('Habilite o Firebase para validar o destino.');
  const migrationReport = JSON.parse(await readFile(resolve(migrationReportFile), 'utf8'));
  const report = {
    startedAt: new Date().toISOString(),
    checks: [],
    errors: []
  };
  const preflight = inspectMigrationReport(migrationReport);
  if (preflight.status !== 'passed') report.errors.push(...preflight.failures);

  const firebase = createFirebase();
  const client = new pg.Client({ connectionString: databaseUrl });
  await client.connect();
  try {
    for (const tenant of migrationReport.tenants ?? []) {
      for (const table of TABLES) {
        const checkName = tenant.tenantId + '/' + table;
        try {
          const keys = await primaryKey(client, table);
          const source = await client.query(
            'SELECT * FROM vant."' + table + '" WHERE tenant_id=$1 ORDER BY ' +
            keys.map(column => '"' + column + '"').join(', '),
            [tenant.tenantId]
          );
          const snapshot = await firebase.firestore.collection('tenants')
            .doc(tenant.tenantId).collection(table).get();
          const destinationIds = new Set(snapshot.docs.map(item => item.id));
          const sourceIds = new Set(source.rows.map(row => documentId(keys.map(key => row[key]))));
          const missing = [...sourceIds].filter(id => !destinationIds.has(id));
          const unexpected = [...destinationIds].filter(id => !sourceIds.has(id));
          const passed = missing.length === 0 && unexpected.length === 0
            && source.rows.length === snapshot.size;
          report.checks.push({
            name: checkName,
            status: passed ? 'passed' : 'failed',
            sourceCount: source.rows.length,
            destinationCount: snapshot.size,
            missing: missing.slice(0, 20),
            unexpected: unexpected.slice(0, 20)
          });
          if (!passed) report.errors.push(checkName + ' possui divergência de IDs/contagem');
        } catch (error) {
          report.checks.push({ name: checkName, status: 'failed', error: error.message });
          report.errors.push(checkName + ': ' + error.message);
        }
      }
    }
  } finally {
    await client.end();
    report.finishedAt = new Date().toISOString();
    const output = resolve(outputFile);
    await mkdir(dirname(output), { recursive: true });
    await writeFile(output, JSON.stringify(report, null, 2));
  }
  report.status = report.errors.length ? 'failed' : 'passed';
  if (report.errors.length) throw new Error('Validação encontrou divergências. Consulte ' + outputFile);
  return report;
}

if (process.argv[1] && import.meta.url === new URL(process.argv[1], 'file:').href) {
  const report = await validateFirestore();
  console.log(JSON.stringify({ status: report.status }));
}
