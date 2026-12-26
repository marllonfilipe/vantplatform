import { getAuth } from 'firebase-admin/auth';

export const AUTH_BACKENDS = Object.freeze(new Set(['legacy', 'dual', 'firebase']));

export function authBackend(env = process.env) {
  const value = env.AUTH_BACKEND || 'legacy';
  if (!AUTH_BACKENDS.has(value)) throw new Error('AUTH_BACKEND inválido.');
  return value;
}

export function normalizeEmail(value) {
  return typeof value === 'string' ? value.trim().toLowerCase() : '';
}

function authError(code, message, retryable = false) {
  const error = new Error(message);
  error.code = code;
  error.retryable = retryable;
  return error;
}

export function createFirebaseAuth(firebase, { env = process.env } = {}) {
  if (!firebase?.app) throw new Error('Firebase App não configurado.');
  const adminAuth = getAuth(firebase.app);

  return {
    backend: authBackend(env),

    async provisionLegacy({ email, password, displayName }) {
      const normalized = normalizeEmail(email);
      if (!normalized || !password) throw new Error('Identidade legada inválida.');
      let user;
      try {
        user = await adminAuth.getUserByEmail(normalized);
      } catch (error) {
        if (error.code !== 'auth/user-not-found') throw error;
        user = await adminAuth.createUser({
          email: normalized,
          password,
          displayName: displayName || undefined,
          disabled: false
        });
        return user.uid;
      }
      user = await adminAuth.updateUser(user.uid, {
        password,
        displayName: displayName || undefined,
        disabled: false
      });
      return user.uid;
    },

    async provisionPlaceholder({ email, displayName, disabled = true }) {
      const normalized = normalizeEmail(email);
      if (!normalized) throw new Error('E-mail inválido.');
      try {
        const user = await adminAuth.getUserByEmail(normalized);
        if (user.disabled !== disabled) {
          await adminAuth.updateUser(user.uid, { disabled });
        }
        return user.uid;
      } catch (error) {
        if (error.code !== 'auth/user-not-found') throw error;
        const user = await adminAuth.createUser({
          email: normalized,
          displayName: displayName || undefined,
          disabled
        });
        return user.uid;
      }
    },

    async signInWithPassword(email, password) {
      const key = env.FIREBASE_WEB_API_KEY?.trim();
      if (!key) throw authError('auth/configuration', 'Firebase Auth sem FIREBASE_WEB_API_KEY.');
      const response = await fetch(
        'https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key='
          + encodeURIComponent(key),
        {
          method: 'POST',
          redirect: 'error',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: normalizeEmail(email), password, returnSecureToken: true }),
          signal: AbortSignal.timeout(10000)
        }
      ).catch(() => {
        throw authError('auth/unavailable', 'Firebase Auth indisponível.', true);
      });
      let body;
      try { body = await response.json(); } catch {
        throw authError('auth/unavailable', 'Resposta inválida do Firebase Auth.', true);
      }
      if (!response.ok || !body.localId || !body.idToken) {
        throw authError('auth/invalid-credential', 'Credenciais inválidas.');
      }
      const decoded = await adminAuth.verifyIdToken(body.idToken, true);
      return { uid: decoded.uid, decoded };
    },

    revoke(uid) {
      return adminAuth.revokeRefreshTokens(uid);
    },

    getUser(uid) {
      return adminAuth.getUser(uid);
    }
  };
}
