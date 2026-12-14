import crypto from 'crypto';

export type TokenRole = 'admin' | 'parent' | 'student';

export interface SignedTokenPayload {
  role: TokenRole;
  familyId: string;
  userId: string;
  username: string;
  name: string;
  avatar: string;
  studentId?: string;
  schoolLevel?: 'media' | 'superiore';
  gradeLabel?: string;
  expiresAt?: string | null; // Scadenza della prova della famiglia (ISO)
  sid?: string; // ID univoco della singola sessione attiva per questo utente
  iat: number;
  exp: number; // Scadenza del token di sessione (unix sec)
}

function getSigningSecret(): string {
  const secret =
    process.env.AUTH_TOKEN_SECRET ||
    process.env.FIREBASE_PRIVATE_KEY ||
    process.env.RESEND_API_KEY;

  if (secret) return secret;

  if (process.env.NODE_ENV === 'production') {
    throw new Error('Missing signing secret environment variable in production.');
  }

  return 'socrate-local-dev-secret-change-in-prod';
}

export function hashPassword(plain: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(plain, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(plain: string, storedHash: string): boolean {
  if (!storedHash || !storedHash.includes(':')) return false;
  const [salt, keyHex] = storedHash.split(':');
  if (!salt || !keyHex) return false;
  try {
    const derived = crypto.scryptSync(plain, salt, 64);
    const storedBuf = Buffer.from(keyHex, 'hex');
    if (derived.length !== storedBuf.length) return false;
    return crypto.timingSafeEqual(derived, storedBuf);
  } catch {
    return false;
  }
}

export function signAuthToken(
  payload: Omit<SignedTokenPayload, 'iat' | 'exp'>,
  ttlSeconds = 60 * 60 * 24 * 30 // 30 giorni di sessione (comunque vincolata a expiresAt della famiglia)
): string {
  const now = Math.floor(Date.now() / 1000);
  const fullPayload: SignedTokenPayload = {
    ...payload,
    iat: now,
    exp: now + ttlSeconds,
  };
  const encoded = Buffer.from(JSON.stringify(fullPayload)).toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSigningSecret())
    .update(encoded)
    .digest('base64url');
  return `v1.${encoded}.${sig}`;
}

export function verifyAuthToken(token: string): SignedTokenPayload | null {
  if (!token || !token.startsWith('v1.')) return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [, encoded, sig] = parts;
  if (!encoded || !sig) return null;

  try {
    const expectedSig = crypto
      .createHmac('sha256', getSigningSecret())
      .update(encoded)
      .digest('base64url');

    const sigBuf = Buffer.from(sig);
    const expectedBuf = Buffer.from(expectedSig);
    if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
      return null;
    }

    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as SignedTokenPayload;
    const now = Math.floor(Date.now() / 1000);
    if (!parsed.exp || parsed.exp < now) {
      return null;
    }

    // Controlla scadenza prova della famiglia (se non admin)
    if (parsed.role !== 'admin' && parsed.expiresAt) {
      const expTime = new Date(parsed.expiresAt).getTime();
      if (!Number.isNaN(expTime) && Date.now() > expTime) {
        return null;
      }
    }

    return parsed;
  } catch {
    return null;
  }
}
