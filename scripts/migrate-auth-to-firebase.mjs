import pg from 'pg';
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { createFirebase, isFirebaseEnabled } from '../src/firebase.mjs';
import { createFirebaseAuth, normalizeEmail } from '../src/firebase-auth.mjs';

const dryRun = !process.argv.includes('--real') && process.env.AUTH_MIGRATION_DRY_RUN !== 'false';
const collisionPolicy = process.env.AUTH_COLLISION_POLICY || '';
const reportFile = resolve(process.env.AUTH_MIGRATION_REPORT_FILE || './migration-reports/firebase-auth-report.json');

export async function migrateAuth({
  databaseUrl = process.env.MIGRATION_DATABASE_URL || process.env.ADMIN_DATABASE_URL,
  dry = dryRun
} = {}) {
  if (!databaseUrl) throw new Error('Defina MIGRATION_DATABASE_URL ou ADMIN_DATABASE_URL.');
  if (!isFirebaseEnabled()) throw new Error('Habilite o Firebase antes da migração de autenticação.');
  const firebase = createFirebase();
  const auth = createFirebaseAuth(firebase);
  const client = new pg.Client({ connectionString: databaseUrl });
  const report = { startedAt: new Date().toISOString(), dryRun: dry, users: 0, migrated: 0, collisions: [], failures: [] };
  await client.connect();

  try {
    const result = await client.query(
      'SELECT id,tenant_id,email,name,active,firebase_uid,auth_migration_status FROM vant.members ORDER BY email,tenant_id'
    );
    const groups = new Map();
    for (const member of result.rows) {
      const email = normalizeEmail(member.email);
      if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        report.failures.push({ memberId: member.id, reason: 'invalid_email' });
        continue;
      }
      const group = groups.get(email) || [];
      group.push(member);
      groups.set(email, group);
    }

    for (const [email, members] of groups) {
      if (members.length > 1) {
        report.collisions.push({
          email,
          tenants: members.map(member => String(member.tenant_id)),
          members: members.map(member => String(member.id))
        });
      }
    }
    if (report.collisions.length && !dry && collisionPolicy !== 'global-identity-approved') {
      throw new Error('Existem colisões de e-mail. Defina AUTH_COLLISION_POLICY=global-identity-approved após aprovação.');
    }

    for (const [email, members] of groups) {
      report.users++;
      const active = members.some(member => member.active);
      try {
        const uid = dry
          ? members.find(member => member.firebase_uid)?.firebase_uid || null
          : await auth.provisionPlaceholder({
            email,
            displayName: members.find(member => member.name)?.name,
            disabled: !active
          });
        if (!dry && uid) {
          for (const member of members) {
            await client.query(
              'UPDATE vant.members SET firebase_uid=$1, auth_migration_status=$2 WHERE tenant_id=$3 AND id=$4',
              [uid, 'pending', member.tenant_id, member.id]
            );
          }
        }
        if (uid) report.migrated += members.length;
      } catch (error) {
        report.failures.push({ email, reason: error.code || error.message });
      }
    }
  } finally {
    await client.end();
    report.finishedAt = new Date().toISOString();
    await mkdir(dirname(reportFile), { recursive: true });
    await writeFile(reportFile, JSON.stringify(report, null, 2));
  }
  if (report.failures.length) throw new Error('Migração de autenticação terminou com falhas.');
  return report;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const report = await migrateAuth();
  console.log(JSON.stringify({
    users: report.users,
    migrated: report.migrated,
    collisions: report.collisions.length,
    reportFile
  }));
}
