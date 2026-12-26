import { getApps, initializeApp, cert } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { getStorage } from 'firebase-admin/storage';
import { getAuth } from 'firebase-admin/auth';

function readServiceAccount() {
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT_JSON?.trim();
  if (!raw) return undefined;
  try {
    const value = JSON.parse(raw);
    if (!value || typeof value !== 'object' || !value.project_id) {
      throw new Error('FIREBASE_SERVICE_ACCOUNT_JSON sem project_id.');
    }
    return value;
  } catch (error) {
    throw new Error('FIREBASE_SERVICE_ACCOUNT_JSON inválido.', { cause: error });
  }
}

export function isFirebaseEnabled(env = process.env) {
  if (env.FIREBASE_ENABLED === 'false') return false;
  return env.FIREBASE_ENABLED === 'true'
    || Boolean(env.FIREBASE_PROJECT_ID || env.FIRESTORE_EMULATOR_HOST
      || env.FIREBASE_SERVICE_ACCOUNT_JSON);
}

export function createFirebase({ environment = process.env.APP_ENV, env = process.env } = {}) {
  if (!isFirebaseEnabled(env)) return null;
  const serviceAccount = readServiceAccount();
  const projectId = env.FIREBASE_PROJECT_ID
    || serviceAccount?.project_id
    || env.GCLOUD_PROJECT
    || (env.FIRESTORE_EMULATOR_HOST ? 'vantplatform-local' : undefined);

  if (!projectId) {
    throw new Error('Defina FIREBASE_PROJECT_ID ou configure ADC para o Firebase.');
  }

  const options = serviceAccount ? { credential: cert(serviceAccount), projectId } : { projectId };
  const app = getApps()[0] ?? initializeApp(options);
  const firestore = getFirestore(app);
  firestore.settings({ ignoreUndefinedProperties: true });

  const bucketName = env.FIREBASE_STORAGE_BUCKET?.trim();
  const storage = bucketName ? getStorage(app).bucket(bucketName) : null;
  const auth = getAuth(app);
  return { app, firestore, storage, auth, projectId, environment };
}

export async function checkFirebaseRuntime(firebase) {
  if (!firebase) return { enabled: false };
  await firebase.firestore.listCollections();
  return {
    enabled: true,
    projectId: firebase.projectId,
    storageConfigured: Boolean(firebase.storage)
  };
}
