export function inspectMigrationReport(report) {
  const failures = [];
  if (!report || typeof report !== 'object') failures.push('relatório de migração ausente');
  if (report?.errors?.length) failures.push('relatório contém erros');
  let tableCount = 0;
  let completeCount = 0;
  for (const tenant of report?.tenants ?? []) {
    for (const table of tenant.tables ?? []) {
      tableCount++;
      if (table.status === 'complete' && Number(table.expected) === Number(table.written)) {
        completeCount++;
      } else {
        failures.push(tenant.tenantId + '/' + table.table + ' não reconciliada');
      }
    }
  }
  if (!tableCount) failures.push('relatório não contém tabelas');
  return {
    status: failures.length ? 'failed' : 'passed',
    failures,
    tableCount,
    completeCount
  };
}

export function inspectValidationReport(report) {
  const failures = [];
  if (!report || typeof report !== 'object') failures.push('relatório de validação ausente');
  if (report?.errors?.length) failures.push('relatório de validação contém erros');
  for (const item of report?.checks ?? []) {
    if (item.status !== 'passed') failures.push(item.name + ' não passou');
  }
  if (!(report?.checks?.length)) failures.push('relatório não contém verificações');
  return {
    status: failures.length ? 'failed' : 'passed',
    failures,
    checkCount: report?.checks?.length ?? 0
  };
}

export function cutoverPreflight({
  env = process.env,
  migrationReport,
  validationReport,
  dependencyReport
} = {}) {
  const migration = inspectMigrationReport(migrationReport);
  const validation = inspectValidationReport(validationReport);
  const checks = [
    ['approval', env.CUTOVER_APPROVED === 'true'],
    ['confirmation', env.CUTOVER_CONFIRMATION === 'REMOVE_POSTGRES_AFTER_VALIDATION'],
    ['firebase', env.FIREBASE_ENABLED === 'true'],
    ['backup', env.BACKUP_VERIFIED === 'true'],
    ['rollback', env.ROLLBACK_PLAN_VERIFIED === 'true'],
    ['migration', migration.status === 'passed'],
    ['validation', validation.status === 'passed'],
    ['postgres-dependencies', dependencyReport?.postgresActive === false],
    ['local-storage-dependencies', dependencyReport?.localStorageActive === false]
  ];
  const failures = checks.filter(([, passed]) => !passed).map(([name]) => name);
  return {
    ready: failures.length === 0,
    failures,
    migration,
    validation,
    checks: Object.fromEntries(checks)
  };
}
