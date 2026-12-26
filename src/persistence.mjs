import { isUuid } from './security.mjs';

const segmentPattern = /^[A-Za-z0-9_-]{1,120}$/;

export const FIRESTORE_COLLECTIONS = Object.freeze([
  'members', 'teams', 'team_members', 'invitations', 'sessions', 'audit',
  'rate_limits', 'business_units', 'pipelines', 'stages', 'accounts',
  'contacts', 'leads', 'deals', 'activities', 'crm_history', 'lead_files',
  'lead_score_state', 'conversations', 'wa_instances', 'wa_messages',
  'wa_notes', 'wa_outbox', 'wa_receipts', 'documents', 'document_chunks',
  'core_runs', 'inference_batches', 'meeting_briefs', 'meeting_minutes',
  'recommendations', 'automation_flows', 'automation_versions',
  'automation_starts', 'automation_attempts', 'jobs', 'notifications',
  'prospect_targets', 'prospect_profiles', 'prospect_account_sources',
  'prospect_people', 'prospect_person_history', 'prospect_fits',
  'prospect_briefs', 'prospect_enrichments', 'prospect_conversions',
  'revenue_goals', 'billing_plans', 'plan_assignments',
  'subscription_requests', 'integration_secrets', 'smtp_diagnostics',
  'agent_controls', 'agent_control_history', 'agent_proposals', 'migration_runs'
]);

function assertSegment(value, label) {
  if (typeof value !== 'string' || !segmentPattern.test(value)) {
    throw new Error(label + ' inválido.');
  }
  return value;
}

export function assertTenantId(tenantId) {
  if (!isUuid(tenantId)) throw new Error('Tenant inválido.');
  return tenantId;
}

export function tenantCollectionPath(tenantId, collectionName) {
  assertTenantId(tenantId);
  const collection = assertSegment(collectionName, 'Nome de collection');
  if (!FIRESTORE_COLLECTIONS.includes(collection)) {
    throw new Error('Collection não permitida: ' + collection);
  }
  return 'tenants/' + tenantId + '/' + collection;
}

export function tenantDocumentPath(tenantId, collectionName, documentId) {
  const id = assertSegment(documentId, 'ID do documento');
  return tenantCollectionPath(tenantId, collectionName) + '/' + id;
}

function scopedData(tenantId, data = {}) {
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    throw new Error('Documento deve ser um objeto.');
  }
  if (data.tenantId !== undefined && data.tenantId !== tenantId) {
    throw new Error('Documento fora do tenant atual.');
  }
  return { ...data, tenantId };
}

export function createTenantPersistence(firestore) {
  if (!firestore || typeof firestore.collection !== 'function') {
    throw new Error('Firestore não configurado.');
  }

  function collection(tenantId, name) {
    return firestore.collection(tenantCollectionPath(tenantId, name));
  }

  function doc(tenantId, name, id) {
    return collection(tenantId, name).doc(assertSegment(id, 'ID do documento'));
  }

  return {
    collection,
    doc,

    async get(tenantId, name, id) {
      const snapshot = await doc(tenantId, name, id).get();
      return snapshot.exists ? { id: snapshot.id, ...snapshot.data() } : null;
    },

    async list(tenantId, name, { where = [], orderBy = [], limit = 100 } = {}) {
      if (!Number.isInteger(limit) || limit < 1 || limit > 1000) {
        throw new Error('Limite inválido.');
      }
      let query = collection(tenantId, name);
      for (const [field, operator, value] of where) {
        query = query.where(assertSegment(field, 'Campo'), operator, value);
      }
      for (const [field, direction = 'asc'] of orderBy) {
        query = query.orderBy(assertSegment(field, 'Campo'), direction);
      }
      const snapshot = await query.limit(limit).get();
      return snapshot.docs.map(item => ({ id: item.id, ...item.data() }));
    },

    async create(tenantId, name, id, data) {
      const ref = doc(tenantId, name, id);
      const now = data?.createdAt ?? new Date();
      await ref.create(scopedData(tenantId, { ...data, createdAt: now, updatedAt: now }));
      return { id: ref.id, ...(await ref.get()).data() };
    },

    async set(tenantId, name, id, data, { merge = true } = {}) {
      const ref = doc(tenantId, name, id);
      const value = scopedData(tenantId, { ...data, updatedAt: data?.updatedAt ?? new Date() });
      await ref.set(value, { merge });
      return { id: ref.id, ...(await ref.get()).data() };
    },

    async update(tenantId, name, id, data) {
      const ref = doc(tenantId, name, id);
      await ref.update(scopedData(tenantId, { ...data, updatedAt: new Date() }));
      return { id: ref.id, ...(await ref.get()).data() };
    },

    async delete(tenantId, name, id) {
      await doc(tenantId, name, id).delete();
    },

    async runTransaction(callback) {
      return firestore.runTransaction(async transaction => callback(transaction));
    },

    batch() {
      const batch = firestore.batch();
      return {
        create: (tenantId, name, id, data) =>
          batch.create(doc(tenantId, name, id), scopedData(assertTenantId(tenantId), data)),
        set: (tenantId, name, id, data, options) =>
          batch.set(doc(tenantId, name, id), scopedData(assertTenantId(tenantId), data), options),
        update: (tenantId, name, id, data) =>
          batch.update(doc(tenantId, name, id), scopedData(assertTenantId(tenantId), data)),
        delete: (tenantId, name, id) => batch.delete(doc(tenantId, name, id)),
        commit: () => batch.commit()
      };
    }
  };
}

export function createPersistence({ pool, firestore } = {}) {
  if (!pool || typeof pool.query !== 'function') {
    throw new Error('Pool PostgreSQL não configurado durante a transição.');
  }
  return {
    backend: firestore ? 'postgres+firestore' : 'postgres',
    sql: pool,
    firestore: firestore ? createTenantPersistence(firestore) : null,
    query: pool.query.bind(pool)
  };
}
