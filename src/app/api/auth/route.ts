import {
  DEFAULT_FAMILY_ID,
  STUDENTS,
  buildStudentProfileFromRecord,
  MIDDLE_SCHOOL_DEFAULT_SUBJECTS,
} from '@/lib/types';
import { signAuthToken, verifyPassword } from '@/lib/auth-token';
import { findAccountByUsername, normalizeUsername } from '@/lib/families';

export const runtime = 'nodejs';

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

    // 1. Account ADMIN (gestione famiglie, utenti e waitlist)
    const adminUsername = normalizeUsername(process.env.ADMIN_USERNAME || 'admin');
    const adminPassword = (process.env.ADMIN_PASSWORD || 'SocrateAdmin2026!').trim();

    if (normalizedUser === adminUsername) {
      if (providedPassword !== adminPassword) {
        return new Response(
          JSON.stringify({ success: false, error: 'Credenziali non valide. Controlla i dati inseriti.' }),
          { status: 401, headers: { 'Content-Type': 'application/json' } }
        );
      }
      const token = signAuthToken({
        role: 'admin',
        familyId: '__admin__',
        userId: 'admin',
        username: adminUsername,
        name: 'Amministratore',
        avatar: '🛡️',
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

    // 2. Famiglia integrata di default (Alessio, Mattia, Genitori)
    const expectedAlessio = (process.env.PASSWORD_ALESSIO || 'Alessio07!').trim();
    const expectedMattia = (process.env.PASSWORD_MATTIA || 'Mattia06!').trim();
    const expectedParent = (process.env.PARENT_PASSWORD || process.env.PARENT_PIN || '1488').trim();

    if (normalizedUser === 'alessio') {
      if (providedPassword !== expectedAlessio) {
        return new Response(
          JSON.stringify({ success: false, error: 'Credenziali non valide. Controlla i dati inseriti.' }),
          { status: 401, headers: { 'Content-Type': 'application/json' } }
        );
      }
      const token = signAuthToken({
        role: 'student',
        familyId: DEFAULT_FAMILY_ID,
        userId: 'alessio',
        username: 'alessio',
        name: 'Alessio',
        avatar: '👦',
        studentId: 'alessio',
        schoolLevel: 'media',
        gradeLabel: '3ª Media',
        expiresAt: null,
      });
      return new Response(
        JSON.stringify({
          success: true,
          user: {
            role: 'alessio',
            familyId: DEFAULT_FAMILY_ID,
            familyName: 'Famiglia Ferreri',
            userId: 'alessio',
            username: 'alessio',
            name: 'Alessio',
            avatar: '👦',
            studentId: 'alessio',
            schoolLevel: 'media',
            gradeLabel: '3ª Media',
            subjects: MIDDLE_SCHOOL_DEFAULT_SUBJECTS,
            token,
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }

    if (normalizedUser === 'mattia') {
      if (providedPassword !== expectedMattia) {
        return new Response(
          JSON.stringify({ success: false, error: 'Credenziali non valide. Controlla i dati inseriti.' }),
          { status: 401, headers: { 'Content-Type': 'application/json' } }
        );
      }
      const token = signAuthToken({
        role: 'student',
        familyId: DEFAULT_FAMILY_ID,
        userId: 'mattia',
        username: 'mattia',
        name: 'Mattia',
        avatar: '🧒',
        studentId: 'mattia',
        schoolLevel: 'media',
        gradeLabel: '3ª Media',
        expiresAt: null,
      });
      return new Response(
        JSON.stringify({
          success: true,
          user: {
            role: 'mattia',
            familyId: DEFAULT_FAMILY_ID,
            familyName: 'Famiglia Ferreri',
            userId: 'mattia',
            username: 'mattia',
            name: 'Mattia',
            avatar: '🧒',
            studentId: 'mattia',
            schoolLevel: 'media',
            gradeLabel: '3ª Media',
            subjects: MIDDLE_SCHOOL_DEFAULT_SUBJECTS,
            token,
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }

    if (normalizedUser === 'genitori') {
      if (providedPassword !== expectedParent) {
        return new Response(
          JSON.stringify({ success: false, error: 'Credenziali non valide. Controlla i dati inseriti.' }),
          { status: 401, headers: { 'Content-Type': 'application/json' } }
        );
      }
      const token = signAuthToken({
        role: 'parent',
        familyId: DEFAULT_FAMILY_ID,
        userId: 'parent-default',
        username: 'genitori',
        name: 'Genitori',
        avatar: '👨‍👩‍👦',
        expiresAt: null,
      });
      return new Response(
        JSON.stringify({
          success: true,
          user: {
            role: 'parent',
            familyId: DEFAULT_FAMILY_ID,
            familyName: 'Famiglia Ferreri',
            userId: 'parent-default',
            username: 'genitori',
            name: 'Genitori',
            avatar: '👨‍👩‍👦',
            students: [STUDENTS.alessio, STUDENTS.mattia],
            token,
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }

    // 3. Famiglie esterne su Firestore
    const found = await findAccountByUsername(normalizedUser);
    if (!found) {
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
      return new Response(
        JSON.stringify({ success: false, error: 'Credenziali non valide. Controlla i dati inseriti.' }),
        { status: 401, headers: { 'Content-Type': 'application/json' } }
      );
    }

    // Controllo stato famiglia (sospesa o prova scaduta)
    if (family.status === 'suspended') {
      return new Response(
        JSON.stringify({
          success: false,
          error: 'Questo account famiglia è momentaneamente sospeso. Contatta info@socratetutor.it.',
        }),
        { status: 403, headers: { 'Content-Type': 'application/json' } }
      );
    }

    if (family.expiresAt) {
      const expTime = new Date(family.expiresAt).getTime();
      if (!Number.isNaN(expTime) && Date.now() > expTime) {
        return new Response(
          JSON.stringify({
            success: false,
            error:
              'Il periodo di prova gratuita di 7 giorni è terminato. Scrivici a info@socratetutor.it per continuare a usare Socrate!',
          }),
          { status: 403, headers: { 'Content-Type': 'application/json' } }
        );
      }
    }

    if (found.type === 'parent' && found.parent) {
      const token = signAuthToken({
        role: 'parent',
        familyId: family.id,
        userId: found.parent.id,
        username: found.parent.username,
        name: found.parent.name,
        avatar: '👨‍👩‍👦',
        expiresAt: family.expiresAt || null,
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
            expiresAt: family.expiresAt || null,
            token,
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }

    if (found.type === 'student' && found.student) {
      const s = found.student;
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
        expiresAt: family.expiresAt || null,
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
