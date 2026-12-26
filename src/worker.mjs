import { stopInference } from './inference.mjs';
import { enqueueTimers } from './timers.mjs';
import { setTimeout as wait } from 'node:timers/promises';
import { createPool, checkRuntime } from './db.mjs';
import { createFirebase, checkFirebaseRuntime } from './firebase.mjs';
import { createPersistence } from './persistence.mjs';
import { isUuid } from './security.mjs';
import { processNext } from './automation.mjs';
import { processOutbox } from '../scripts/process-firestore-outbox.mjs';

const tenant = process.env.VANT_WORKER_TENANT;
if (!isUuid(tenant)) throw Error('Defina VANT_WORKER_TENANT.');
const once = process.argv.includes('--once');
const pool = createPool(process.env.DATABASE_URL);
const firebase = createFirebase({ environment: process.env.APP_ENV });
createPersistence({ pool, firestore: firebase?.firestore });
let stopping = false;
let nextOutbox = 0;
process.once('SIGTERM', () => { stopping = true; });
process.once('SIGINT', () => { stopping = true; });

try {
  await checkRuntime(pool);
  await checkFirebaseRuntime(firebase);
  let nextScan = 0;
  do {
    if (Date.now() >= nextScan) {
      await enqueueTimers(pool, tenant);
      nextScan = Date.now() + 30000;
    }
    if (firebase && Date.now() >= nextOutbox) {
      try {
        await processOutbox({ databaseUrl: process.env.OUTBOX_DATABASE_URL || process.env.DATABASE_URL, once: true });
      } catch (error) {
        console.error(JSON.stringify({ event: 'firestore.outbox.error', message: error.message }));
      }
      nextOutbox = Date.now() + 5000;
    }
    const processed = await processNext(pool, tenant);
    if (!processed && !once && !stopping) await wait(1000);
  } while (!once && !stopping);
} finally {
  stopInference();
  await pool.end();
}
