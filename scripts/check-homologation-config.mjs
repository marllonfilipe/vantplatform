const required = [
  'APP_ENV',
  'APP_ORIGIN',
  'FIREBASE_ENABLED',
  'FIREBASE_PROJECT_ID',
  'FIREBASE_STORAGE_BUCKET',
  'MIGRATION_DATABASE_URL',
  'ADMIN_DATABASE_URL'
];

const missing = required.filter(name => !process.env[name]?.trim());
if ((process.env.AUTH_BACKEND === 'dual' || process.env.AUTH_BACKEND === 'firebase') && !process.env.FIREBASE_WEB_API_KEY?.trim()) missing.push('FIREBASE_WEB_API_KEY');
if (!process.env.OUTBOX_DATABASE_URL?.trim() && !process.env.DATABASE_URL?.trim()) missing.push('OUTBOX_DATABASE_URL ou DATABASE_URL');

const credentialConfigured = Boolean(
  process.env.FIREBASE_SERVICE_ACCOUNT_JSON?.trim()
  || process.env.GOOGLE_APPLICATION_CREDENTIALS?.trim()
  || process.env.GOOGLE_APPLICATION_CREDENTIALS_JSON?.trim()
  || process.env.FIRESTORE_EMULATOR_HOST?.trim()
);
if (!credentialConfigured) missing.push('Firebase credential/ADC/emulator');

const warnings = [];
if (process.env.APP_ENV !== 'staging') warnings.push('APP_ENV deveria ser staging.');
if (process.env.FIREBASE_ENABLED !== 'true') warnings.push('FIREBASE_ENABLED precisa ser true.');
if (process.env.MIGRATION_DRY_RUN !== 'true') warnings.push('MIGRATION_DRY_RUN não está true; confirme a execução.');
if (process.env.CUTOVER_APPROVED === 'true') warnings.push('CUTOVER_APPROVED está true; mantenha false até a aprovação final.');
if (process.env.CUTOVER_DRY_RUN === 'false') warnings.push('CUTOVER_DRY_RUN está false; o preflight não executa retirada automaticamente.');

const result = {
  status: missing.length ? 'failed' : 'ready',
  missing,
  warnings,
  checked: required
};
console.log(JSON.stringify(result, null, 2));
if (missing.length) process.exitCode = 1;
