import { assertTenantId } from './persistence.mjs';
import { isUuid } from './security.mjs';

export const DEFAULT_MAX_PRIVATE_FILE_BYTES = 10 * 1024 * 1024;
export const ALLOWED_PRIVATE_MIME_TYPES = Object.freeze(new Set([
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp',
  'text/plain',
  'text/csv',
  'application/json',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
]));

function assertFileId(fileId) {
  if (!isUuid(fileId)) throw new Error('Identificador de arquivo inválido.');
  return fileId;
}

export function privateStoragePath(tenantId, fileId) {
  return 'tenants/' + assertTenantId(tenantId) + '/files/' + assertFileId(fileId);
}

function assertBytes(bytes, maxBytes) {
  if (!(bytes instanceof Uint8Array) || bytes.byteLength > maxBytes) {
    throw new Error('Arquivo ausente ou excede o limite permitido.');
  }
}

function assertContentType(contentType) {
  if (!ALLOWED_PRIVATE_MIME_TYPES.has(contentType)) {
    throw new Error('Tipo MIME não permitido.');
  }
  return contentType;
}

export function createFirebasePrivateStorage(bucket, {
  maxBytes = DEFAULT_MAX_PRIVATE_FILE_BYTES
} = {}) {
  if (!bucket || typeof bucket.file !== 'function') {
    throw new Error('Firebase Storage não configurado.');
  }
  if (!Number.isInteger(maxBytes) || maxBytes < 1) {
    throw new Error('Limite de arquivo inválido.');
  }

  return {
    path: privateStoragePath,

    async write(tenantId, fileId, bytes, { contentType, metadata = {} } = {}) {
      assertBytes(bytes, maxBytes);
      assertContentType(contentType);
      const path = privateStoragePath(tenantId, fileId);
      const file = bucket.file(path);
      await file.save(Buffer.from(bytes), {
        resumable: false,
        public: false,
        metadata: {
          contentType,
          metadata: {
            tenantId: assertTenantId(tenantId),
            fileId: assertFileId(fileId),
            ...metadata
          }
        }
      });
      return { path, size: bytes.byteLength, contentType };
    },

    async read(tenantId, fileId) {
      const path = privateStoragePath(tenantId, fileId);
      const file = bucket.file(path);
      const [metadata] = await file.getMetadata();
      if (metadata.metadata?.tenantId !== tenantId) {
        throw new Error('Metadados do arquivo não pertencem ao tenant.');
      }
      const [bytes] = await file.download();
      return bytes;
    },

    async remove(tenantId, fileId) {
      await bucket.file(privateStoragePath(tenantId, fileId)).delete();
    }
  };
}
