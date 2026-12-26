import { readdir, readFile, writeFile, mkdir } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const roots = ['src', 'scripts', 'package.json', 'compose.yaml'];
const patterns = [
  ['pg-package', /"pg"\s*:/],
  ['pg-import', /from ['"]pg['"]/],
  ['database-url', /DATABASE_URL|ADMIN_DATABASE_URL/],
  ['sql-query', /\.query\s*\(|SELECT\s|INSERT\s+INTO|UPDATE\s+vant\.|DELETE\s+FROM/],
  ['local-storage', /PRIVATE_FILE_ROOT|writePrivateFile|readPrivateFile/]
];

async function filesUnder(path) {
  const absolute = resolve(path);
  let stat;
  try { stat = await (await import('node:fs/promises')).stat(absolute); } catch { return []; }
  if (stat.isFile()) return [absolute];
  const entries = await readdir(absolute, { withFileTypes: true });
  const nested = await Promise.all(entries.map(entry => filesUnder(join(absolute, entry.name))));
  return nested.flat();
}

export async function auditCutoverDependencies({ outputFile = process.env.CUTOVER_DEPENDENCIES_FILE || './migration-reports/cutover-dependencies.json' } = {}) {
  const files = (await Promise.all(roots.map(filesUnder))).flat();
  const findings = [];
  for (const file of files) {
    const content = await readFile(file, 'utf8');
    for (const [kind, pattern] of patterns) {
      if (pattern.test(content)) findings.push({ kind, file: file.replace(resolve('.') + '\\', '') });
    }
  }
  const result = {
    checkedAt: new Date().toISOString(),
    postgresActive: findings.some(item => ['pg-package', 'pg-import', 'database-url', 'sql-query'].includes(item.kind)),
    localStorageActive: findings.some(item => item.kind === 'local-storage'),
    findings
  };
  const output = resolve(outputFile);
  await mkdir(resolve(output, '..'), { recursive: true });
  await writeFile(output, JSON.stringify(result, null, 2));
  console.log(JSON.stringify({ postgresActive: result.postgresActive, localStorageActive: result.localStorageActive, output }));
  return result;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  await auditCutoverDependencies();
}
