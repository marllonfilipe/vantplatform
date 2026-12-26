import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { spawn } from 'node:child_process';

const reportFile = resolve(process.env.COMPLETE_MIGRATION_REPORT_FILE || './migration-reports/complete-migration-report.json');
const dryRun = process.env.MIGRATION_DRY_RUN !== 'false';
const results = [];
const startedAt = new Date().toISOString();

function run(label, script, args = [], extraEnv = {}) {
  return new Promise(resolvePromise => {
    const command = process.platform === 'win32' ? 'node.exe' : process.execPath;
    const child = spawn(command, [script, ...args], {
      env: { ...process.env, ...extraEnv },
      stdio: ['ignore', 'pipe', 'pipe']
    });
    let stdout = '';
    let stderr = '';
    child.stdout.on('data', chunk => { stdout += chunk; });
    child.stderr.on('data', chunk => { stderr += chunk; });
    child.on('close', code => resolvePromise({
      label,
      status: code === 0 ? 'passed' : 'failed',
      exitCode: code,
      stdout: stdout.slice(-4000),
      stderr: stderr.slice(-4000)
    }));
  });
}

async function step(label, script, args = [], extraEnv = {}) {
  const result = await run(label, script, args, extraEnv);
  results.push(result);
  if (result.status !== 'passed') throw new Error(label + ' falhou.');
}

try {
  if (!process.env.ADMIN_DATABASE_URL && !process.env.MIGRATION_DATABASE_URL) {
    throw new Error('Defina ADMIN_DATABASE_URL ou MIGRATION_DATABASE_URL.');
  }
  await step('configuração de homologação', 'scripts/check-homologation-config.mjs');
  await step('migrations PostgreSQL de transição', 'scripts/migrate.mjs');
  await step('inventário Firebase Auth', 'scripts/migrate-auth-to-firebase.mjs');
  await step('migração Firestore', 'scripts/migrate-firestore.mjs');
  await step('quality gate', 'scripts/quality-gate.mjs');

  if (dryRun) {
    results.push({ label: 'reconciliação Firestore', status: 'skipped', reason: 'MIGRATION_DRY_RUN=true' });
  } else {
    await step('reconciliação Firestore', 'scripts/validate-firestore.mjs');
    await step('processamento inicial da outbox', 'scripts/process-firestore-outbox.mjs', ['--once']);
  }

  const audit = await run('auditoria de dependências do cutover', 'scripts/audit-cutover-dependencies.mjs');
  results.push(audit);
  const cutover = await run('preflight do cutover', 'scripts/cutover-firestore.mjs');
  results.push(cutover);

  const blocked = cutover.status !== 'passed';
  const report = {
    status: blocked ? 'blocked' : 'passed',
    dryRun,
    startedAt,
    finishedAt: new Date().toISOString(),
    results
  };
  await mkdir(dirname(reportFile), { recursive: true });
  await writeFile(reportFile, JSON.stringify(report, null, 2));
  console.log(JSON.stringify({ status: report.status, reportFile }));
  if (blocked) process.exitCode = 2;
} catch (error) {
  const report = {
    status: 'failed',
    dryRun,
    startedAt,
    finishedAt: new Date().toISOString(),
    error: error.message,
    results
  };
  await mkdir(dirname(reportFile), { recursive: true });
  await writeFile(reportFile, JSON.stringify(report, null, 2));
  console.error(JSON.stringify({ status: report.status, reportFile, error: error.message }));
  process.exitCode = 1;
}
