import { mkdir, writeFile } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import { resolve } from 'node:path';

const suites = [
  ['unit', ['--test', 'tests/unit.test.mjs']],
  ['firebase', ['--test', 'tests/firebase-foundation.test.mjs']],
  ['security', ['--test', 'tests/storage-security.test.mjs']],
  ['quality', ['--test', 'tests/quality-gates.test.mjs']]
];

if (process.env.RUN_INTEGRATION_TESTS === 'true') {
  suites.push(['integration', ['--test', 'tests/integration.test.mjs']]);
}

function runSuite(name, args) {
  return new Promise(resolvePromise => {
    const child = spawn(process.execPath, args, { stdio: ['ignore', 'pipe', 'pipe'], env: process.env });
    let stdout = '';
    let stderr = '';
    child.stdout.on('data', chunk => { stdout += chunk; });
    child.stderr.on('data', chunk => { stderr += chunk; });
    child.on('close', code => resolvePromise({
      name,
      status: code === 0 ? 'passed' : 'failed',
      exitCode: code,
      stdout,
      stderr
    }));
  });
}

const startedAt = new Date().toISOString();
const results = [];
for (const [name, args] of suites) results.push(await runSuite(name, args));
const report = {
  startedAt,
  finishedAt: new Date().toISOString(),
  status: results.every(item => item.status === 'passed') ? 'passed' : 'failed',
  suites: results
};
const output = resolve(process.env.QUALITY_REPORT_FILE || './migration-reports/quality-gate-report.json');
await mkdir(resolve(output, '..'), { recursive: true });
await writeFile(output, JSON.stringify(report, null, 2));
console.log(JSON.stringify({ status: report.status, output, suites: results.map(item => [item.name, item.status]) }));
if (report.status !== 'passed') process.exitCode = 1;
