import { createHmac, timingSafeEqual } from 'node:crypto';

export const PRIVILEGED_ROLES = Object.freeze(new Set(['owner', 'manager']));

export function assertTenantAccess(sessionTenant, requestedTenant) {
  if (typeof sessionTenant !== 'string' || sessionTenant !== requestedTenant) {
    throw new Error('Acesso entre tenants bloqueado.');
  }
  return true;
}

export function canWriteTenant(role) {
  return PRIVILEGED_ROLES.has(role);
}

export function verifySignedPayload({ payload, signature, secret, timestamp, now = Date.now(), maxSkewMs = 5 * 60 * 1000 }) {
  if (typeof payload !== 'string' || typeof signature !== 'string' || typeof secret !== 'string') return false;
  if (!Number.isFinite(Number(timestamp)) || Math.abs(now - Number(timestamp)) > maxSkewMs) return false;
  const expected = createHmac('sha256', secret)
    .update(String(timestamp) + '.' + payload)
    .digest('hex');
  const actual = Buffer.from(signature, 'utf8');
  const wanted = Buffer.from(expected, 'utf8');
  return actual.length === wanted.length && timingSafeEqual(actual, wanted);
}
