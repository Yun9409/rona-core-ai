const MAX_MLKIT_SESSION_ID_LENGTH = 120;
const DEFAULT_MLKIT_SESSION_ID = 'kora_sess_default';
const SAFE_MLKIT_SESSION_ID_RE = /^[A-Za-z0-9_.-]+$/;

function fnv1a32Hex(input: string): string {
  const bytes = new TextEncoder().encode(input);
  let hash = 0x811c9dc5;
  for (let i = 0; i < bytes.length; i++) {
    hash ^= bytes[i];
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

export function sanitizeOptionalMlKitSessionId(raw?: string | null): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;

  if (
    trimmed.length <= MAX_MLKIT_SESSION_ID_LENGTH &&
    trimmed !== '.' &&
    trimmed !== '..' &&
    SAFE_MLKIT_SESSION_ID_RE.test(trimmed)
  ) {
    return trimmed;
  }

  const hashHex = fnv1a32Hex(trimmed);
  let cleaned = trimmed
    .replace(/[^A-Za-z0-9_.-]+/g, '_')
    .replace(/_{2,}/g, '_')
    .replace(/^_+|_+$/g, '');

  const maxBaseLen = MAX_MLKIT_SESSION_ID_LENGTH - 1 - hashHex.length;
  if (cleaned.length > maxBaseLen) {
    cleaned = cleaned.slice(0, maxBaseLen).replace(/_+$/g, '');
  }

  if (!cleaned || cleaned === '.' || cleaned === '..' || !/[A-Za-z0-9]/.test(cleaned)) {
    return `kora_sess_${hashHex}`;
  }
  return `${cleaned}_${hashHex}`;
}

export function sanitizeMlKitSessionId(
  raw?: string | null,
  fallback = DEFAULT_MLKIT_SESSION_ID
): string {
  return (
    sanitizeOptionalMlKitSessionId(raw) ??
    sanitizeOptionalMlKitSessionId(fallback) ??
    DEFAULT_MLKIT_SESSION_ID
  );
}
