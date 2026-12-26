import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { cutoverPreflight } from '../src/validation.mjs';

async function readJson(path) {
  try {
    return JSON.parse(await readFile(resolve(path), 'utf8'));
  } catch (error) {
    if (error.code === 'ENOENT') return null;
    throw error;
  }
}

const migrationFile = process.env.MIGRATION_REPORT_FILE || './migration-reports/firestore-migration-report.json';
const validationFile = process.env.MIGRATION_VALIDATION_REPORT_FILE || './migration-reports/firestore-validation-report.json';
const dependencyFile = process.env.CUTOVER_DEPENDENCIES_FILE || './migration-reports/cutover-dependencies.json';
const migration = await readJson(migrationFile);
const validation = await readJson(validationFile);
const dependencies = await readJson(dependencyFile);
const result = cutoverPreflight({
  migrationReport: migration,
  validationReport: validation,
  dependencyReport: dependencies,
  env: process.env
});

console.log(JSON.stringify(result, null, 2));
if (!result.ready) {
  console.error('Cutover bloqueado. Resolva todos os pré-requisitos antes da missão 9.');
  process.exitCode = 1;
} else if (process.env.CUTOVER_DRY_RUN !== 'false') {
  console.log('Preflight aprovado; CUTOVER_DRY_RUN ainda está ativo.');
} else {
  console.error('A plataforma ainda exige a execução operacional supervisionada do cutover.');
  process.exitCode = 2;
}
