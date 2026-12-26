import { createPool, checkRuntime } from './db.mjs';
import { createFirebase, checkFirebaseRuntime } from './firebase.mjs';
import { authBackend, createFirebaseAuth } from './firebase-auth.mjs';
import { createPersistence } from './persistence.mjs';
import { createPrivateFileStore } from './storage.mjs';
import { createApp } from './app.mjs';
import { featureRoutes } from './routes.mjs';
import { servePage } from './pages.mjs';

const pool = createPool(process.env.DATABASE_URL);
const firebase = createFirebase({ environment: process.env.APP_ENV });
const persistence = createPersistence({ pool, firestore: firebase?.firestore });
const authAdapter = firebase ? createFirebaseAuth(firebase) : null;
if (authBackend() !== 'legacy' && !authAdapter) {
  throw new Error('AUTH_BACKEND exige Firebase Authentication configurado.');
}
const fileStorage = (firebase?.storage || process.env.PRIVATE_FILE_ROOT)
  ? createPrivateFileStore({ root: process.env.PRIVATE_FILE_ROOT, bucket: firebase?.storage })
  : null;
await checkRuntime(pool);
await checkFirebaseRuntime(firebase);

const server = createApp({
  pool, persistence, fileStorage, authAdapter, origin: process.env.APP_ORIGIN,
  environment: process.env.APP_ENV, featureRoutes, servePage
});
server.listen(Number(process.env.PORT ?? 3000), process.env.BIND_HOST ?? '127.0.0.1');

function shutdown() {
  server.close(async () => { await pool.end(); });
  server.closeIdleConnections();
}
process.once('SIGTERM', shutdown);
process.once('SIGINT', shutdown);
