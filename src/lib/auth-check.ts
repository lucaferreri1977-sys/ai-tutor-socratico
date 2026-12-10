import { DEFAULT_FAMILY_ID, UserRole } from './types';
import { verifyAuthToken } from './auth-token';
import { isActiveSessionValid } from './active-session';

export interface AuthorizedUser {
  role: UserRole;
  familyId: string;
  userId: string;
  username: string;
  name: string;
  studentId?: string;
  schoolLevel?: 'media' | 'superiore';
  gradeLabel?: string;
  sid?: string;
  isAdmin: boolean;
  isParent: boolean;
  isStudent: boolean;
}

export function getAuthorizedUser(req: Request): AuthorizedUser | null {
  const authHeader = req.headers.get('x-user-auth') || req.headers.get('x-family-pin') || '';
  const token = authHeader.trim();
  if (!token) return null;

  // 1. Token firmato HMAC v1 (nuovo standard per Admin, Famiglie Firestore e Famiglia Default)
  if (token.startsWith('v1.')) {
    const payload = verifyAuthToken(token);
    if (!payload) return null;

    if (payload.role === 'admin') {
      return {
        role: 'admin',
        familyId: '__admin__',
        userId: payload.userId,
        username: payload.username,
        name: payload.name,
        sid: payload.sid,
        isAdmin: true,
        isParent: false,
        isStudent: false,
      };
    }

    if (payload.role === 'parent') {
      return {
        role: 'parent',
        familyId: payload.familyId,
        userId: payload.userId,
        username: payload.username,
        name: payload.name,
        sid: payload.sid,
        isAdmin: false,
        isParent: true,
        isStudent: false,
      };
    }

    return {
      role: payload.studentId === 'alessio' || payload.studentId === 'mattia' ? payload.studentId : 'student',
      familyId: payload.familyId,
      userId: payload.userId,
      username: payload.username,
      name: payload.name,
      studentId: payload.studentId || payload.userId,
      schoolLevel: payload.schoolLevel || 'media',
      gradeLabel: payload.gradeLabel,
      sid: payload.sid,
      isAdmin: false,
      isParent: false,
      isStudent: true,
    };
  }

  // 2. Retrocompatibilità per eventuali sessioni legacy già salvate sui dispositivi di casa
  const passAlessio = (process.env.PASSWORD_ALESSIO || 'Alessio07!').trim();
  const passMattia = (process.env.PASSWORD_MATTIA || 'Mattia06!').trim();
  const passParent = (process.env.PARENT_PIN || '1488').trim();

  if (token === passAlessio) {
    return {
      role: 'alessio',
      familyId: DEFAULT_FAMILY_ID,
      userId: 'alessio',
      username: 'alessio',
      name: 'Alessio',
      studentId: 'alessio',
      schoolLevel: 'media',
      gradeLabel: '3ª Media',
      isAdmin: false,
      isParent: false,
      isStudent: true,
    };
  }
  if (token === passMattia) {
    return {
      role: 'mattia',
      familyId: DEFAULT_FAMILY_ID,
      userId: 'mattia',
      username: 'mattia',
      name: 'Mattia',
      studentId: 'mattia',
      schoolLevel: 'media',
      gradeLabel: '3ª Media',
      isAdmin: false,
      isParent: false,
      isStudent: true,
    };
  }
  if (token === passParent) {
    return {
      role: 'parent',
      familyId: DEFAULT_FAMILY_ID,
      userId: 'parent-default',
      username: 'genitori',
      name: 'Genitori',
      isAdmin: false,
      isParent: true,
      isStudent: false,
    };
  }

  return null;
}

export function isParentAuthorized(req: Request): boolean {
  const user = getAuthorizedUser(req);
  return !!user && (user.isParent || user.isAdmin);
}

export function isAdminAuthorized(req: Request): boolean {
  const user = getAuthorizedUser(req);
  return !!user && user.isAdmin;
}

/**
 * Verifica sia la validità del token sia che sia l'UNICA sessione attiva per questo utente.
 * Se un altro dispositivo ha effettuato login con lo stesso account, restituisce replaced: true.
 */
export async function verifyAuthorizedSession(
  req: Request
): Promise<{ user: AuthorizedUser | null; replaced: boolean }> {
  const user = getAuthorizedUser(req);
  if (!user) return { user: null, replaced: false };

  const valid = await isActiveSessionValid(user.familyId, user.userId, user.sid);
  if (!valid) {
    return { user: null, replaced: true };
  }

  return { user, replaced: false };
}

export function sessionReplacedResponse() {
  return new Response(
    JSON.stringify({
      error: 'Sessione terminata: è stato effettuato un nuovo accesso con questo utente da un altro dispositivo.',
      code: 'SESSION_REPLACED',
    }),
    { status: 401, headers: { 'Content-Type': 'application/json' } }
  );
}
