import crypto from 'crypto';
import {
  buildStudentProfileFromRecord,
  MIDDLE_SCHOOL_DEFAULT_SUBJECTS,
  resolveStudentSubscription,
} from '@/lib/types';
import { signAuthToken, verifyPassword } from '@/lib/auth-token';
import { registerActiveSession } from '@/lib/active-session';
import { ensureDefaultFamilyRecord, findAccountByUsername, normalizeUsername } from '@/lib/families';

export const runtime = 'nodejs';

// Protezione anti brute-force in memoria (finestra 10 minuti)
const LOGIN_WINDOW_MS = 10 * 60 * 1000;
const MAX_FAILURES_PER_ACCOUNT = 10;
const MAX_FAILURES_PER_IP = 25;
const failedLoginStore = new Map<string, { count: number; resetAt: number }>();

function getClientIp(req: Request): string {
  const forwarded = req.headers.get('x-forwarded-for');
  if (forwarded) return forwarded.split(',')[0].trim();
  return req.headers.get('x-real-ip')?.trim() || 'unknown';
}

function isRateLimited(key: string, maxAttempts: number): boolean {
  const now = Date.now();
  const entry = failedLoginStore.get(key);
  if (!entry) return false;
  if (now > entry.resetAt) {
    failedLoginStore.delete(key);
    return false;
  }
  return entry.count >= maxAttempts;
}

function recordLoginFailure(key: string): void {
  const now = Date.now();
  const entry = failedLoginStore.get(key);
  if (!entry || now > entry.resetAt) {
    failedLoginStore.set(key, { count: 1, resetAt: now + LOGIN_WINDOW_MS });
  } else {
    entry.count += 1;
  }
  if (failedLoginStore.size > 2000) {
    for (const [k, v] of failedLoginStore.entries()) {
      if (now > v.resetAt) failedLoginStore.delete(k);
    }
  }
}

function clearLoginFailures(key: string): void {
  failedLoginStore.delete(key);
}

function safeStringEqual(a: string, b: string): boolean {
  const hashA = crypto.createHash('sha256').update(a).digest();
  const hashB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

export async function POST(req: Request) {
  try {
    const { username, password } = (await req.json()) as {
      username?: string;
      password?: string;
    };

    const providedPassword = (password || '').trim();
    const normalizedUser = normalizeUsername(username || '');

    if (!normalizedUser || !providedPassword) {
      return new Response(
        JSON.stringify({ success: false, error: 'Inserisci sia il nome utente che la password.' }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      );
    }

    const clientIp = getClientIp(req);
    const ipKey = `ip:${clientIp}`;
    const acctKey = `acct:${clientIp}:${normalizedUser}`;

    if (
      isRateLimited(ipKey, MAX_FAILURES_PER_IP) ||
      isRateLimited(acctKey, MAX_FAILURES_PER_ACCOUNT)
    ) {
      return new Response(
        JSON.stringify({
          success: false,
          error: 'Troppi tentativi di accesso falliti. Attendi qualche minuto prima di riprovare.',
        }),
        {
          status: 429,
          headers: { 'Content-Type': 'application/json', 'Retry-After': '600' },
        }
      );
    }

    // 1. Account ADMIN (gestione famiglie, utenti e waitlist)
    const adminUsername = normalizeUsername(process.env.ADMIN_USERNAME || 'admin');
    const adminPassword = (process.env.ADMIN_PASSWORD || '').trim();

    if (normalizedUser === adminUsername) {
      if (!adminPassword || !safeStringEqual(providedPassword, adminPassword)) {
        recordLoginFailure(ipKey);
        recordLoginFailure(acctKey);
        return new Response(
          JSON.stringify({ success: false, error: 'Credenziali non valide. Controlla i dati inseriti.' }),
          { status: 401, headers: { 'Content-Type': 'application/json' } }
        );
      }
      clearLoginFailures(acctKey);
      const sid = await registerActiveSession({
        familyId: '__admin__',
        userId: 'admin',
        username: adminUsername,
        role: 'admin',
      });
      const token = signAuthToken({
        role: 'admin',
        familyId: '__admin__',
        userId: 'admin',
        username: adminUsername,
        name: 'Amministratore',
        avatar: '🛡️',
        sid,
      });
      return new Response(
        JSON.stringify({
          success: true,
          user: {
            role: 'admin',
            familyId: '__admin__',
            familyName: 'Amministrazione Socrate',
            userId: 'admin',
            username: adminUsername,
            name: 'Amministratore',
            avatar: '🛡️',
            token,
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }

    // 2. Assicura che la famiglia principale esista su Firestore e cerca tra tutte le famiglie (inclusa default)
    await ensureDefaultFamilyRecord();
    const found = await findAccountByUsername(normalizedUser);
    if (!found) {
      recordLoginFailure(ipKey);
      recordLoginFailure(acctKey);
      return new Response(
        JSON.stringify({ success: false, error: 'Credenziali non valide. Controlla i dati inseriti.' }),
        { status: 401, headers: { 'Content-Type': 'application/json' } }
      );
    }

    const { family } = found;

    // Controllo password prima di rivelare lo stato dell'account
    const passwordMatches =
      found.type === 'parent'
        ? !!found.parent && verifyPassword(providedPassword, found.parent.passwordHash)
        : !!found.student && verifyPassword(providedPassword, found.student.passwordHash);

    if (!passwordMatches) {
      recordLoginFailure(ipKey);
      recordLoginFailure(acctKey);
      return new Response(
        JSON.stringify({ success: false, error: 'Credenziali non valide. Controlla i dati inseriti.' }),
        { status: 401, headers: { 'Content-Type': 'application/json' } }
      );
    }

    clearLoginFailures(acctKey);

    // Controllo sospensione manuale della famiglia (il profilo genitore NON scade mai per expiresAt!)
    if (family.status === 'suspended') {
      return new Response(
        JSON.stringify({
          success: false,
          error: 'Questo account famiglia è momentaneamente sospeso. Contatta info@socratetutor.it.',
        }),
        { status: 403, headers: { 'Content-Type': 'application/json' } }
      );
    }

    if (found.type === 'parent' && found.parent) {
      const sid = await registerActiveSession({
        familyId: family.id,
        userId: found.parent.id,
        username: found.parent.username,
        role: 'parent',
      });
      const token = signAuthToken({
        role: 'parent',
        familyId: family.id,
        userId: found.parent.id,
        username: found.parent.username,
        name: found.parent.name,
        avatar: '👨‍👩‍👦',
        // Il profilo Genitore non scade mai: può sempre consultare lo storico e rinnovare i figli
        expiresAt: null,
        sid,
      });

      return new Response(
        JSON.stringify({
          success: true,
          user: {
            role: 'parent',
            familyId: family.id,
            familyName: family.name,
            userId: found.parent.id,
            username: found.parent.username,
            name: found.parent.name,
            avatar: '👨‍👩‍👦',
            students: (family.students || []).map(buildStudentProfileFromRecord),
            expiresAt: null,
            token,
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }

    if (found.type === 'student' && found.student) {
      const s = found.student;
      const studentSub = resolveStudentSubscription(family, s);
      if (studentSub.status === 'suspended') {
        return new Response(
          JSON.stringify({
            success: false,
            error:
              'Questo profilo studente è momentaneamente sospeso. Chiedi al genitore di verificare dall’Area Genitori.',
          }),
          { status: 403, headers: { 'Content-Type': 'application/json' } }
        );
      }
      if (studentSub.expiresAt) {
        const expTime = new Date(studentSub.expiresAt).getTime();
        if (!Number.isNaN(expTime) && Date.now() > expTime) {
          return new Response(
            JSON.stringify({
              success: false,
              error:
                studentSub.plan === 'trial'
                  ? 'La prova gratuita di 7 giorni è terminata! Chiedi al genitore di accedere all’Area Genitori per attivare 30 giorni completi.'
                  : 'I 30 giorni di accesso sono terminati (nessun rinnovo automatico). Chiedi al genitore di accedere all’Area Genitori per rinnovare!',
            }),
            { status: 403, headers: { 'Content-Type': 'application/json' } }
          );
        }
      }

      const sid = await registerActiveSession({
        familyId: family.id,
        userId: s.id,
        username: s.username,
        role: 'student',
      });
      const token = signAuthToken({
        role: 'student',
        familyId: family.id,
        userId: s.id,
        username: s.username,
        name: s.name,
        avatar: s.avatar || '🎓',
        studentId: s.id,
        schoolLevel: s.schoolLevel || 'media',
        gradeLabel: s.gradeLabel,
        expiresAt: studentSub.expiresAt || null,
        sid,
      });

      return new Response(
        JSON.stringify({
          success: true,
          user: {
            role: 'student',
            familyId: family.id,
            familyName: family.name,
            userId: s.id,
            username: s.username,
            name: s.name,
            avatar: s.avatar || '🎓',
            studentId: s.id,
            schoolLevel: s.schoolLevel || 'media',
            highSchoolTrack: s.highSchoolTrack,
            gradeLabel: s.gradeLabel,
            subjects: s.subjects && s.subjects.length > 0 ? s.subjects : MIDDLE_SCHOOL_DEFAULT_SUBJECTS,
            expiresAt: family.expiresAt || null,
            token,
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }

    return new Response(
      JSON.stringify({ success: false, error: 'Credenziali non valide. Controlla i dati inseriti.' }),
      { status: 401, headers: { 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    console.error('Auth error:', error);
    return new Response(
      JSON.stringify({ success: false, error: 'Errore durante la verifica delle credenziali.' }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    );
  }
}
